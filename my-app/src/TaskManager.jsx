import React, { useEffect, useState } from "react";

/**
 * TaskManager Component
 * - Uses TailwindCSS for styling
 * - Fetches first 10 tasks on load (GET /tasks)
 * - Add task via POST /tasks
 * - Edit task via PUT /tasks/{id}
 * - Delete task via DELETE /tasks/{id}
 * - Show All button loads remaining tasks from backend
 *
 * API expectations:
 * - GET /tasks -> returns an array of tasks
 * - POST /tasks with body { title, description, status } -> returns created task
 * - PUT /tasks/{id} with updated fields -> returns updated task
 * - DELETE /tasks/{id} -> returns 204 or removed task
 *
 * Task shape (example):
 * { id: 1, title: "...", description: "...", status: false }
 */

export default function TaskManager() {
  const [tasks, setTasks] = useState([]); // will hold first 10 tasks
  const [allTasksCache, setAllTasksCache] = useState(null); // optional cache for "Show All"
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: "", description: "", status: false });
  const [editId, setEditId] = useState(null);
  const [editValues, setEditValues] = useState({ title: "", description: "", status: false });
  const [message, setMessage] = useState("");

  const task_root = "http://127.0.0.1:8000/"; // Adjust if your API is hosted elsewhere

  // Load first 10 tasks on mount
  useEffect(() => {
    fetchFirstTen();
  }, []);

  async function fetchFirstTen() {
    setLoading(true);
    try {
      // Try requesting all tasks and take first 10 — most backends support filtering but this is generic
      const res = await fetch(`${task_root}tasks/`);
      if (!res.ok) throw new Error("Failed to fetch tasks");
      const data = await res.json();
      setTasks(Array.isArray(data) ? data.slice(0, 10) : []);
      setAllTasksCache(Array.isArray(data) ? data : null);
    } catch (err) {
      console.error(err);
      setMessage("Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddTask(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        title: newTask.title,
        description: newTask.description,
        status: newTask.status || false,
      };
      const res = await fetch(`${task_root}tasks/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to create task");
      const created = await res.json();
      // Prepend newly created task to the tasks list and keep max 10
      setTasks(prev => [created, ...prev].slice(0, 10));
      // Invalidate cache
      setAllTasksCache(null);
      setModalOpen(false);
      setNewTask({ title: "", description: "", status: false });
      setMessage("Task added.");
    } catch (err) {
      console.error(err);
      setMessage("Failed to add task.");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  }

  function openEdit(task) {
    setEditId(task.id);
    setEditValues({ title: task.title, description: task.description, status: !!task.status });
  }

  function cancelEdit() {
    setEditId(null);
    setEditValues({ title: "", description: "", status: false });
  }

  async function saveEdit(id) {
    setLoading(true);
    try {
      const payload = { title: editValues.title, description: editValues.description, status: editValues.status };
      const res = await fetch(`${task_root}tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update task");
      const updated = await res.json();
      setTasks(prev => prev.map(t => (t.id === id ? updated : t)));
      setAllTasksCache(null);
      cancelEdit();
      setMessage("Task updated.");
    } catch (err) {
      console.error(err);
      setMessage("Failed to update task.");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    setLoading(true);
    try {
      const res = await fetch(`${task_root}tasks/${id}`, { method: "DELETE" });
      if (!(res.ok || res.status === 204)) throw new Error("Failed to delete");
      setTasks(prev => prev.filter(t => t.id !== id));
      setAllTasksCache(null);
      setMessage("Task deleted.");
    } catch (err) {
      console.error(err);
      setMessage("Failed to delete task.");
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(""), 3000);
    }
  }

  // Toggle status quickly from table checkbox - triggers PUT
  async function toggleStatus(task) {
    const id = task.id;
    const newStatus = !task.status;
    // Optimistic update
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, status: newStatus } : t)));
    try {
      const res = await fetch(`${task_root}tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to toggle status");
      const updated = await res.json();
      setTasks(prev => prev.map(t => (t.id === id ? updated : t)));
      setAllTasksCache(null);
    } catch (err) {
      console.error(err);
      // Revert if failed
      setTasks(prev => prev.map(t => (t.id === id ? { ...t, status: task.status } : t)));
      setMessage("Failed to update status.");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  // Show all remaining tasks (beyond first 10)
  async function handleShowAll() {
    setLoading(true);
    try {
      let all = allTasksCache;
      if (!all) {
        const res = await fetch(`${task_root}tasks/`);
        if (!res.ok) throw new Error("Failed to fetch all tasks");
        all = await res.json();
        setAllTasksCache(all);
      }
      const remaining = Array.isArray(all) ? all.slice(10) : [];
      if (remaining.length === 0) {
        setMessage("No extra tasks.");
        setTimeout(() => setMessage(""), 3000);
        return;
      }
      // Append remaining tasks below current table items
      setTasks(prev => [...prev, ...remaining]);
    } catch (err) {
      console.error(err);
      setMessage("Failed to load extra tasks.");
      setTimeout(() => setMessage(""), 3000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Task</h1>
        <div>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded shadow hover:bg-blue-700"
            onClick={() => setModalOpen(true)}
          >
            Add
          </button>
        </div>
      </div>

      {message && (
        <div className="mb-4 text-sm text-gray-700">{message}</div>
      )}

      <div className="overflow-x-auto bg-white rounded shadow">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">ID</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Title</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Description</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Status</th>
              <th className="px-4 py-2 text-center text-xs font-medium text-gray-500">Edit</th>
              <th className="px-4 py-2 text-center text-xs font-medium text-gray-500">Delete</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">Loading...</td>
              </tr>
            )}

            {!loading && tasks.length === 0 && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">No tasks found.</td>
              </tr>
            )}

            {tasks.map(task => {
              const isEditing = editId === task.id;
              return (
                <tr key={task.id} className={`${isEditing ? "bg-yellow-50" : ""}`}>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{task.id}</td>

                  <td className="px-4 py-3 whitespace-nowrap text-sm">
                    {isEditing ? (
                      <input
                        className="w-full border rounded px-2 py-1 text-sm"
                        value={editValues.title}
                        onChange={e => setEditValues(prev => ({ ...prev, title: e.target.value }))}
                      />
                    ) : (
                      <div className="text-gray-900">{task.title}</div>
                    )}
                  </td>

                  <td className="px-4 py-3 text-sm max-w-xl">
                    {isEditing ? (
                      <textarea
                        className="w-full border rounded px-2 py-1 text-sm"
                        value={editValues.description}
                        onChange={e => setEditValues(prev => ({ ...prev, description: e.target.value }))}
                      />
                    ) : (
                      <div className="text-gray-700 truncate">{task.description}</div>
                    )}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap text-sm">
                    {isEditing ? (
                      <label className="inline-flex items-center">
                        <input
                          type="checkbox"
                          checked={!!editValues.status}
                          onChange={e => setEditValues(prev => ({ ...prev, status: e.target.checked }))}
                          className="form-checkbox h-4 w-4"
                        />
                        <span className="ml-2 text-sm">Done</span>
                      </label>
                    ) : (
                      <button
                        className={`px-2 py-1 rounded border text-sm ${task.status ? "bg-green-100" : "bg-red-100"}`}
                        onClick={() => toggleStatus(task)}
                      >
                        {task.status ? "Done" : "Not done"}
                      </button>
                    )}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                    {isEditing ? (
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          className="px-3 py-1 bg-green-600 text-white rounded text-sm"
                          onClick={() => saveEdit(task.id)}
                        >
                          Save
                        </button>
                        <button
                          className="px-3 py-1 bg-gray-200 rounded text-sm"
                          onClick={cancelEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        className="px-3 py-1 bg-yellow-400 text-white rounded text-sm"
                        onClick={() => openEdit(task)}
                      >
                        Edit
                      </button>
                    )}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                    <button
                      className="px-3 py-1 bg-red-600 text-white rounded text-sm"
                      onClick={() => handleDelete(task.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-center">
        <button
          className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
          onClick={handleShowAll}
        >
          Show All
        </button>
      </div>

      {/* Modal for adding a task */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black opacity-40" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white rounded-lg shadow-lg w-11/12 max-w-xl p-6 z-10">
            <h2 className="text-xl font-semibold mb-4">Add New Task</h2>
            <form onSubmit={handleAddTask} className="text-black">
              <div className="mb-3 " >
                <label className="block text-sm font-medium mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  className="w-full border rounded px-3 py-2"
                  value={newTask.title}
                  onChange={e => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>

              <div className="mb-3">
                <label className="block text-sm font-medium mb-1">Task Description</label>
                <textarea
                  className="w-full border rounded px-3 py-2"
                  value={newTask.description}
                  onChange={e => setNewTask(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="mb-4">
                <label className="inline-flex items-center">
                  <input
                    type="checkbox"
                    checked={newTask.status}
                    onChange={e => setNewTask(prev => ({ ...prev, status: e.target.checked }))}
                    className="form-checkbox h-4 w-4"
                  />
                  <span className="ml-2 text-sm">Mark as done</span>
                </label>
                <div className="text-xs text-gray-500 mt-1">(Status defaults to false if unchecked)</div>
              </div>

              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  className="px-4 py-2 rounded bg-gray-200"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
