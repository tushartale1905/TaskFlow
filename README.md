# TaskFlow — Task Management System

TaskFlow is a modular, full-stack Task Management System built with **Python**, **FastAPI**, **Pydantic v2**, **thread-safe JSON file storage**, and a **React (Vite)** frontend.

---

## Features

- Full task **CRUD** operations (`POST`, `GET`, `PATCH`, `DELETE`)
- **Priorities** (`low`, `medium`, `high`, `urgent`) with true numeric urgency sorting
- **Deadlines** normalized to UTC with dynamic `is_overdue` calculation
- **Status tracking** with finite state-machine transition guards (`todo`, `in_progress`, `done`, `cancelled`) and automatic `completed_at` lifecycle management
- **Search, filtering, sorting, and pagination** (`search`, `status`, `priority`, `overdue`, `due_before`, `due_after`, `sort_by`, `sort_order`, `limit`, `offset`)
- **Strict input validation** using Pydantic v2 (`extra="forbid"`, whitespace normalization, UTC conversion, field bounds)
- **Custom exceptions & global error handlers** with a consistent JSON error envelope (`{"error": {"code", "message", "details?"}}`)
- **Safe JSON persistence** using `threading.RLock` + atomic writes (`NamedTemporaryFile` + `fsync` + `os.replace`) and corrupt-file detection
- **Automated unit & API integration tests** using `pytest` and FastAPI `TestClient` with `dependency_overrides`
- **React frontend** with live create/edit form, status dropdown, delete confirmation, inline error display, and search/filter/sort toolbar

---

## Architecture & Request Flow

```text
React / Postman / Swagger UI
        │
        ▼
  routers/tasks.py         (HTTP layer, Query validation, Dependency Injection)
        │
        ▼
  schemas/task.py          (Pydantic v2 input/output contracts)
        │
        ▼
  services/task_service.py (Business rules, state machine, search/filter/sort/paging)
        │
        ▼
  repositories/task_repository.py (Entity mapping + read-modify-write RLock)
        │
        ▼
  repositories/json_storage.py    (Atomic UTF-8 JSON I/O)
        │
        ▼
  backend/data/tasks.json
```

Any domain or validation error short-circuits into `app/exception/handlers.py` and returns a clean, uniform JSON response.

---

## Modular Folder Structure

```text
TaskFlow/
├── README.md
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py                   # App metadata, API prefix, CORS, dynamic TASKS_FILE path
│   │   ├── main.py                     # FastAPI entry point, CORS, exception handlers, router mount
│   │   ├── exception/
│   │   │   ├── __init__.py
│   │   │   └── handlers.py             # Custom exception hierarchy & global FastAPI handlers
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── task.py                 # TaskStatus, TaskPriority enums & Task dataclass
│   │   ├── repositories/
│   │   │   ├── __init__.py
│   │   │   ├── json_storage.py         # Thread-safe JSON array storage with atomic writes
│   │   │   └── task_repository.py      # Task CRUD repository backed by JSONStorage
│   │   ├── routers/
│   │   │   ├── __init__.py
│   │   │   └── tasks.py                # /tasks REST endpoints & Depends(get_task_service)
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── task.py                 # TaskCreate, TaskUpdate, TaskStatusUpdate, TaskResponse, TaskListResponse
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   └── task_service.py         # CRUD orchestration, transition rules, overdue, search/filter/sort
│   │   └── utils/
│   │       ├── __init__.py
│   │       └── helpers.py              # UUID4 IDs, UTC helpers, text normalization, overdue check
│   ├── data/
│   │   └── tasks.json                  # Runtime JSON storage file (auto-created if missing)
│   └── tests/
│       ├── test_service.py             # Unit tests for utils, schemas, storage & service
│       └── test_api.py                 # Integration tests with FastAPI TestClient
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api.js                      # Centralized fetch client & error-envelope parser
        ├── App.jsx                     # TaskForm, FilterToolbar, TaskList & error banner
        ├── App.css                     # Clean responsive styles
        └── main.jsx                    # React root mount
```

---

## Status Transition Rules

| Current Status | Allowed Next Statuses | `completed_at` Behavior |
|---|---|---|
| `todo` | `in_progress`, `done`, `cancelled` | Set when moving to `done` |
| `in_progress` | `todo`, `done`, `cancelled` | Set when moving to `done` |
| `done` | `todo`, `in_progress` | Cleared (`null`) when reopened; preserved on edits |
| `cancelled` | `todo` | Remains `null` (`cancelled → done` returns `409 Conflict`) |

Repeating the same status is allowed (idempotent).

---

## How to Run

### 1. Backend (FastAPI + Uvicorn)
Open **Terminal 1** inside `backend/`:

```powershell
cd "d:\Antigravity IDE\TaskFlow\backend"
# Create/activate virtual environment if using .venv:
# python -m venv .venv
# .\.venv\Scripts\Activate.ps1
# pip install fastapi "uvicorn[standard]" pytest httpx

uvicorn app.main:app --reload
```

- API Base URL: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health Check: `http://127.0.0.1:8000/health`

### 2. Frontend (React + Vite)
Open **Terminal 2** inside `frontend/` *(keep Terminal 1 running)*:

```powershell
cd "d:\Antigravity IDE\TaskFlow\frontend"
npm install
npm run dev
```

- App URL: `http://localhost:5173`

### 3. Automated Tests (`pytest`)
From `backend/`:

```powershell
python -m pytest -v
```

Runs all **13 tests** (9 unit tests in `tests/test_service.py` + 4 API integration tests in `tests/test_api.py`) using isolated `tmp_path` storage — `backend/data/tasks.json` is never modified by tests.

---

## API Endpoints

Base prefix for task routes: **`/api/v1`**

| Method | Path | Description | Success Status | Common Error Codes |
|---|---|---|---|---|
| `GET` | `/` | Welcome message & quick links | `200 OK` | — |
| `GET` | `/health` | Server health check | `200 OK` | — |
| `POST` | `/api/v1/tasks` | Create a new task | `201 Created` | `422` validation error |
| `GET` | `/api/v1/tasks` | List tasks (search, filter, sort, paginate) | `200 OK` | `422` invalid query param |
| `GET` | `/api/v1/tasks/{task_id}` | Get a single task by ID | `200 OK` | `404 TASK_NOT_FOUND` |
| `PATCH` | `/api/v1/tasks/{task_id}` | Partially update a task (`null` clears optional fields) | `200 OK` | `400`, `404`, `409`, `422` |
| `PATCH` | `/api/v1/tasks/{task_id}/status` | Update only a task's status | `200 OK` | `404`, `409`, `422` |
| `DELETE` | `/api/v1/tasks/{task_id}` | Delete a task | `204 No Content` | `404 TASK_NOT_FOUND` |

### Supported Query Parameters on `GET /api/v1/tasks`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `search` | `string` | — | Case-insensitive match in `title` and `description` |
| `status` | `todo \| in_progress \| done \| cancelled` | — | Filter by status |
| `priority` | `low \| medium \| high \| urgent` | — | Filter by priority |
| `overdue` | `boolean` | — | `true` for overdue tasks only, `false` otherwise |
| `due_before` | ISO datetime | — | Tasks with deadline on or before timestamp |
| `due_after` | ISO datetime | — | Tasks with deadline on or after timestamp |
| `sort_by` | `created_at \| updated_at \| deadline \| priority \| title` | `created_at` | Sort field (dateless tasks always appear last) |
| `sort_order` | `asc \| desc` | `desc` | Sort direction |
| `limit` | `int` (`1..100`) | `20` | Page size |
| `offset` | `int` (`>= 0`) | `0` | Number of items to skip |

---

## Standard Error Response Format

```json
{
  "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "Cannot transition task status from 'cancelled' to 'done'."
  }
}
```

Validation errors (`422`) also include a `details` array listing each failing field.

---

## Future Roadmap (GenAI Extensions)

Because the codebase is layered, AI features can be added cleanly as `app/services/ai_service.py` + `app/routers/ai.py` without modifying existing core layers:

1. **AI Subtask Breakdown** — turn a complex task title into actionable subtasks.
2. **Natural-Language Task Creation** — parse free text into validated `TaskCreate` JSON (`title`, `priority`, `deadline`).
3. **Daily Standup Summary** — summarize overdue, in-progress, and recently completed tasks.
