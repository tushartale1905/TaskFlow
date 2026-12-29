import { useEffect, useMemo, useState } from "react";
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

const STATUS_META = {
  todo: { label: "To Do" },
  in_progress: { label: "In Progress" },
  done: { label: "Done" },
  cancelled: { label: "Cancelled" },
};

const BOARD_COLUMNS = ["todo", "in_progress", "done", "cancelled"];

function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDeadlineInfo(iso, isOverdue, status) {
  if (!iso) return { text: "No deadline", tone: "muted" };
  const target = new Date(iso);
  const formatted = target.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  if (status === "done") return { text: formatted, tone: "muted" };
  if (isOverdue) {
    const diffMs = Date.now() - target.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    const diffHours = Math.max(1, Math.floor(diffMs / 3600000));
    const ago = diffDays >= 1 ? `${diffDays}d ago` : `${diffHours}h ago`;
    return { text: `Overdue · ${ago}`, tone: "danger" };
  }

  const diffMs = target.getTime() - Date.now();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return { text: `Today · ${formatted}`, tone: "warning" };
  if (diffDays === 1) return { text: `Tomorrow · ${formatted}`, tone: "info" };
  return { text: formatted, tone: "normal" };
}

/* --- Minimal inline SVG icons (zero extra dependencies) --- */
const Icon = {
  Logo: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Plus: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  ),
  Search: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  Refresh: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M21 12a9 9 0 1 1-2.64-6.36L21 8m0-5v5h-5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Sun: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  Moon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  List: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  Board: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4" width="5" height="16" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="10" y="4" width="5" height="11" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="17" y="4" width="4" height="14" rx="1.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  Edit: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Trash: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Calendar: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M16 3v4M8 3v4M3 10h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  Check: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Close: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  EmptyBox: () => (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 10h8M8 14h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(true);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [viewMode, setViewMode] = useState("list"); // "list" | "board"
  const [theme, setTheme] = useState(() => localStorage.getItem("tf-theme") || "light");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState(null);

  function showToast(message, type = "success") {
    setToast({ message, type, id: Date.now() });
  }

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("tf-theme", theme);
  }, [theme]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setModalOpen(false);
        setDeleteTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function loadAll(activeFilters = filters) {
    setLoading(true);
    try {
      const [filteredRes, summaryRes] = await Promise.all([
        fetchTasks({ ...activeFilters, limit: 100 }),
        fetchTasks({ limit: 100 }),
      ]);
      setTasks(filteredRes.items);
      setTotal(filteredRes.total);
      setAllTasks(summaryRes.items);
      setApiOnline(true);
    } catch (err) {
      setApiOnline(false);
      showToast(err.message || "Cannot reach FastAPI backend.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const stats = useMemo(() => {
    const counts = { total: allTasks.length, todo: 0, in_progress: 0, done: 0, overdue: 0 };
    for (const t of allTasks) {
      if (t.status === "todo") counts.todo += 1;
      if (t.status === "in_progress") counts.in_progress += 1;
      if (t.status === "done") counts.done += 1;
      if (t.is_overdue) counts.overdue += 1;
    }
    counts.pct = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
    return counts;
  }, [allTasks]);

  const hasActiveFilters =
    filters.search ||
    filters.status ||
    filters.priority ||
    filters.overdue ||
    filters.sort_by !== "created_at" ||
    filters.sort_order !== "desc";

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      deadline: toDatetimeLocal(task.deadline),
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.title.trim()) {
      setFormError("Please enter a task title.");
      return;
    }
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
        showToast("Task updated successfully.");
      } else {
        await createTask(payload);
        showToast("New task created.");
      }
      setModalOpen(false);
      await loadAll(filters);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(task, newStatus) {
    if (task.status === newStatus) return;
    try {
      await updateTaskStatus(task.id, newStatus);
      showToast(`Moved to ${STATUS_META[newStatus].label}.`);
      await loadAll(filters);
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function handleQuickToggle(task) {
    const next = task.status === "done" ? "todo" : "done";
    await handleStatusChange(task, next);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTask(deleteTarget.id);
      showToast("Task deleted.");
      setDeleteTarget(null);
      await loadAll(filters);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  function renderTaskCard(task, compact = false) {
    const due = formatDeadlineInfo(task.deadline, task.is_overdue, task.status);
    const isDone = task.status === "done";
    const isCancelled = task.status === "cancelled";

    return (
      <article
        key={task.id}
        className={`task-card prio-strip-${task.priority} ${isDone ? "is-done" : ""} ${
          isCancelled ? "is-cancelled" : ""
        } ${compact ? "is-compact" : ""}`}
      >
        <div className="task-main">
          <button
            type="button"
            className={`check-btn ${isDone ? "checked" : ""}`}
            title={isDone ? "Reopen task" : "Mark as done"}
            aria-label={isDone ? "Reopen task" : "Mark as done"}
            disabled={isCancelled}
            onClick={() => handleQuickToggle(task)}
          >
            {isDone && <Icon.Check />}
          </button>

          <div className="task-body">
            <div className="task-title-row">
              <h3 className="task-title">{task.title}</h3>
              <span className={`pill pill-prio-${task.priority}`}>
                <span className="pill-dot" />
                {task.priority}
              </span>
            </div>

            {task.description && (
              <p className="task-desc">{task.description}</p>
            )}

            <div className="task-meta-row">
              <span className={`due-chip due-${due.tone}`}>
                <Icon.Calendar />
                {due.text}
              </span>

              {task.completed_at && (
                <span className="meta-note">
                  Completed{" "}
                  {new Date(task.completed_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="task-actions">
          <select
            className={`status-select status-tone-${task.status}`}
            value={task.status}
            onChange={(e) => handleStatusChange(task, e.target.value)}
            aria-label="Task status"
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <button
            type="button"
            className="icon-btn"
            title="Edit task"
            aria-label="Edit task"
            onClick={() => openEditModal(task)}
          >
            <Icon.Edit />
          </button>

          <button
            type="button"
            className="icon-btn icon-btn-danger"
            title="Delete task"
            aria-label="Delete task"
            onClick={() => setDeleteTarget(task)}
          >
            <Icon.Trash />
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="app-shell">
      {/* Sticky Top Navbar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <Icon.Logo />
            </div>
            <div>
              <div className="brand-name">TaskFlow</div>
              <div className="brand-status">
                <span className={`status-dot ${apiOnline ? "online" : "offline"}`} />
                {apiOnline ? "API connected" : "API offline"}
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={viewMode === "list" ? "active" : ""}
                onClick={() => setViewMode("list")}
                title="List view"
              >
                <Icon.List />
                <span>List</span>
              </button>
              <button
                type="button"
                className={viewMode === "board" ? "active" : ""}
                onClick={() => setViewMode("board")}
                title="Board view"
              >
                <Icon.Board />
                <span>Board</span>
              </button>
            </div>

            <button
              type="button"
              className="btn-icon"
              onClick={() => loadAll(filters)}
              title="Refresh tasks"
              aria-label="Refresh tasks"
            >
              <Icon.Refresh />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === "light" ? <Icon.Moon /> : <Icon.Sun />}
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreateModal}
            >
              <Icon.Plus />
              <span>New Task</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-container">
        {/* Hero / KPI Summary Row */}
        <section className="stats-grid" aria-label="Task summary">
          <button
            type="button"
            className={`stat-card ${!filters.status && !filters.overdue ? "selected" : ""}`}
            onClick={() => setFilters({ ...filters, status: "", overdue: "" })}
          >
            <span className="stat-label">Total Tasks</span>
            <span className="stat-value">{stats.total}</span>
            <span className="stat-sub">Across all statuses</span>
          </button>

          <button
            type="button"
            className={`stat-card stat-info ${filters.status === "in_progress" ? "selected" : ""}`}
            onClick={() =>
              setFilters({
                ...filters,
                status: filters.status === "in_progress" ? "" : "in_progress",
                overdue: "",
              })
            }
          >
            <span className="stat-label">In Progress</span>
            <span className="stat-value">{stats.in_progress}</span>
            <span className="stat-sub">{stats.todo} waiting in To Do</span>
          </button>

          <button
            type="button"
            className={`stat-card stat-success ${filters.status === "done" ? "selected" : ""}`}
            onClick={() =>
              setFilters({
                ...filters,
                status: filters.status === "done" ? "" : "done",
                overdue: "",
              })
            }
          >
            <span className="stat-label">Completed</span>
            <div className="stat-value-row">
              <span className="stat-value">{stats.done}</span>
              <span className="stat-pct">{stats.pct}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${stats.pct}%` }} />
            </div>
          </button>

          <button
            type="button"
            className={`stat-card stat-danger ${filters.overdue === "true" ? "selected" : ""}`}
            onClick={() =>
              setFilters({
                ...filters,
                overdue: filters.overdue === "true" ? "" : "true",
                status: "",
              })
            }
          >
            <span className="stat-label">Overdue</span>
            <span className="stat-value">{stats.overdue}</span>
            <span className="stat-sub">
              {stats.overdue > 0 ? "Needs attention" : "All caught up"}
            </span>
          </button>
        </section>

        {/* Smart Toolbar */}
        <section className="toolbar">
          <div className="search-box">
            <Icon.Search />
            <input
              type="text"
              placeholder="Search tasks by title or description..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
            {filters.search && (
              <button
                type="button"
                className="clear-inline"
                onClick={() => setFilters({ ...filters, search: "" })}
                aria-label="Clear search"
              >
                <Icon.Close />
              </button>
            )}
          </div>

          <div className="toolbar-controls">
            <select
              className="control-select"
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
              aria-label="Filter by priority"
            >
              <option value="">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              className="control-select"
              value={filters.sort_by}
              onChange={(e) => setFilters({ ...filters, sort_by: e.target.value })}
              aria-label="Sort field"
            >
              <option value="created_at">Sort: Created</option>
              <option value="updated_at">Sort: Updated</option>
              <option value="deadline">Sort: Deadline</option>
              <option value="priority">Sort: Priority</option>
              <option value="title">Sort: Title</option>
            </select>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                setFilters({
                  ...filters,
                  sort_order: filters.sort_order === "desc" ? "asc" : "desc",
                })
              }
              title="Toggle sort direction"
            >
              {filters.sort_order === "desc" ? "↓ Desc" : "↑ Asc"}
            </button>
          </div>
        </section>

        {/* Status Filter Chips */}
        <div className="chip-bar">
          <div className="chip-group">
            {[
              { value: "", label: "All" },
              { value: "todo", label: "To Do" },
              { value: "in_progress", label: "In Progress" },
              { value: "done", label: "Done" },
              { value: "cancelled", label: "Cancelled" },
            ].map((chip) => (
              <button
                key={chip.value || "all"}
                type="button"
                className={`chip ${filters.status === chip.value ? "active" : ""}`}
                onClick={() => setFilters({ ...filters, status: chip.value })}
              >
                {chip.label}
              </button>
            ))}

            <button
              type="button"
              className={`chip chip-danger ${filters.overdue === "true" ? "active" : ""}`}
              onClick={() =>
                setFilters({
                  ...filters,
                  overdue: filters.overdue === "true" ? "" : "true",
                })
              }
            >
              Overdue Only
            </button>
          </div>

          <div className="results-meta">
            <span>
              Showing <strong>{tasks.length}</strong> of <strong>{total}</strong>
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                className="link-btn"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="skeleton-list">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton-card" />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Icon.EmptyBox />
            </div>
            <h3>{hasActiveFilters ? "No matching tasks" : "No tasks yet"}</h3>
            <p>
              {hasActiveFilters
                ? "Try adjusting your search or clearing your active filters."
                : "Create your first task to start tracking priorities and deadlines."}
            </p>
            <div className="empty-actions">
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                >
                  Reset Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={openCreateModal}
                >
                  <Icon.Plus />
                  <span>Create First Task</span>
                </button>
              )}
            </div>
          </div>
        ) : viewMode === "list" ? (
          <div className="task-list">
            {tasks.map((task) => renderTaskCard(task, false))}
          </div>
        ) : (
          <div className="board-grid">
            {BOARD_COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col);
              return (
                <section key={col} className="board-col">
                  <header className="board-col-header">
                    <span className={`col-dot col-dot-${col}`} />
                    <h2>{STATUS_META[col].label}</h2>
                    <span className="col-count">{colTasks.length}</span>
                  </header>
                  <div className="board-col-body">
                    {colTasks.length === 0 ? (
                      <div className="board-empty">No tasks</div>
                    ) : (
                      colTasks.map((task) => renderTaskCard(task, true))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2>{editingId ? "Edit Task" : "Create New Task"}</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <Icon.Close />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              {formError && <div className="inline-error">{formError}</div>}

              <label className="field">
                <span>Title *</span>
                <input
                  type="text"
                  placeholder="e.g., Prepare FastAPI deployment notes"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  maxLength={120}
                  autoFocus
                  required
                />
              </label>

              <label className="field">
                <span>Description</span>
                <textarea
                  rows="3"
                  placeholder="Optional details, acceptance criteria, or links..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  maxLength={1000}
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Priority</span>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>

                <label className="field">
                  <span>Deadline</span>
                  <input
                    type="datetime-local"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  />
                </label>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="modal modal-sm" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2>Delete Task</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close modal"
              >
                <Icon.Close />
              </button>
            </div>
            <p className="confirm-text">
              Are you sure you want to permanently delete{" "}
              <strong>“{deleteTarget.title}”</strong>? This cannot be undone.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? "Deleting..." : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div key={toast.id} className={`toast toast-${toast.type}`} role="status">
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
