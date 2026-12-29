import { useEffect, useState } from "react";
import {
  createTask,
  deleteTask,
  fetchTasks,
  updateTask,
  updateTaskStatus,
} from "./api";
import "./App.css";

const EMPTY_FORM = {
  title: "",
  description: "",
  priority: "medium",
  deadline: "",
};

const DEFAULT_FILTERS = {
  search: "",
  status: "",
  priority: "",
  overdue: "",
  sort_by: "created_at",
  sort_order: "desc",
};

function formatDate(iso) {
  if (!iso) return "No deadline";
  return new Date(iso).toLocaleString();
}

function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  async function loadTasks(activeFilters = filters) {
    setLoading(true);
    try {
      const data = await fetchTasks(activeFilters);
      setTasks(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err.message || "Failed to load tasks. Is FastAPI running?");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const payload = {
      title: form.title,
      description: form.description.trim() ? form.description : null,
      priority: form.priority,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
    };

    try {
      if (editingId) {
        await updateTask(editingId, payload);
      } else {
        await createTask(payload);
      }
      resetForm();
      await loadTasks(filters);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(task) {
    setError("");
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      deadline: toDatetimeLocal(task.deadline),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleStatusChange(taskId, newStatus) {
    setError("");
    try {
      await updateTaskStatus(taskId, newStatus);
      await loadTasks(filters);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(taskId, title) {
    if (!window.confirm(`Delete task "${title}"?`)) return;
    setError("");
    try {
      await deleteTask(taskId);
      if (editingId === taskId) resetForm();
      await loadTasks(filters);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>TaskFlow</h1>
          <p className="subtitle">Matching tasks: {total}</p>
        </div>
        <button className="btn" onClick={() => loadTasks(filters)}>
          Refresh
        </button>
      </header>

      {error && (
        <div className="alert">
          <span>{error}</span>
          <button className="alert-close" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      <form className="form-card" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit Task" : "Create Task"}</h2>

        <div className="form-grid">
          <input
            type="text"
            placeholder="Task title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <select
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="urgent">Urgent Priority</option>
          </select>

          <textarea
            rows="2"
            placeholder="Description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <input
            type="datetime-local"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
          />
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Save Changes" : "Add Task"}
          </button>
          {editingId && (
            <button className="btn" type="button" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="filter-card">
        <input
          type="text"
          placeholder="Search title or description..."
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />

        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={filters.priority}
          onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          value={filters.overdue}
          onChange={(e) => setFilters({ ...filters, overdue: e.target.value })}
        >
          <option value="">All Deadlines</option>
          <option value="true">Overdue Only</option>
          <option value="false">Not Overdue</option>
        </select>

        <select
          value={filters.sort_by}
          onChange={(e) => setFilters({ ...filters, sort_by: e.target.value })}
        >
          <option value="created_at">Sort: Created</option>
          <option value="updated_at">Sort: Updated</option>
          <option value="deadline">Sort: Deadline</option>
          <option value="priority">Sort: Priority</option>
          <option value="title">Sort: Title</option>
        </select>

        <select
          value={filters.sort_order}
          onChange={(e) =>
            setFilters({ ...filters, sort_order: e.target.value })
          }
        >
          <option value="desc">Desc</option>
          <option value="asc">Asc</option>
        </select>

        <button
          className="btn"
          type="button"
          onClick={() => setFilters(DEFAULT_FILTERS)}
        >
          Clear
        </button>
      </section>

      {loading ? (
        <p className="muted">Loading tasks...</p>
      ) : tasks.length === 0 ? (
        <div className="empty">No matching tasks found.</div>
      ) : (
        <div className="task-list">
          {tasks.map((task) => (
            <article
              key={task.id}
              className={`task-card ${task.is_overdue ? "overdue" : ""}`}
            >
              <div className="task-top">
                <h3>{task.title}</h3>
                <div className="badges">
                  <span className={`badge priority-${task.priority}`}>
                    {task.priority}
                  </span>
                  <span className={`badge status-${task.status}`}>
                    {task.status.replace("_", " ")}
                  </span>
                  {task.is_overdue && (
                    <span className="badge badge-overdue">overdue</span>
                  )}
                </div>
              </div>

              {task.description && (
                <p className="description">{task.description}</p>
              )}

              <div className="meta">
                <span>Due: {formatDate(task.deadline)}</span>
                {task.completed_at && (
                  <span>Completed: {formatDate(task.completed_at)}</span>
                )}
              </div>

              <div className="card-actions">
                <select
                  value={task.status}
                  onChange={(e) => handleStatusChange(task.id, e.target.value)}
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <button className="btn" onClick={() => handleEdit(task)}>
                  Edit
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDelete(task.id, task.title)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}