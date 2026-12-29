# TaskFlow — Task Management System

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688)
![Pydantic](https://img.shields.io/badge/Pydantic-v2-E92063)
![React](https://img.shields.io/badge/React-Vite-61DAFB)
![Tests](https://img.shields.io/badge/Tests-pytest%20%7C%2013%20cases-success)

TaskFlow is a modular, full-stack Task Management System built with **Python**, **FastAPI**, **Pydantic v2**, **thread-safe JSON file storage**, and a **React (Vite)** frontend.

- **Repository:** https://github.com/tushartale1905/TaskFlow

---

## Screenshots

> Images load from `docs/screenshots/`. Make sure all 9 PNG files below are saved with these exact filenames and pushed to GitHub so every image renders cleanly.

| # | Functionality | File Path | What It Demonstrates |
|---|---|---|---|
| 1 | List View (Light Mode) | `docs/screenshots/01-ui-list-light.png` | Dashboard KPI cards, priority strips, quick-complete toggle & deadline chips |
| 2 | Kanban Board View (Dark Mode) | `docs/screenshots/02-ui-board-dark.png` | 4 status columns (`To Do`, `In Progress`, `Done`, `Cancelled`) & theme toggle |
| 3 | Create / Edit Task Modal | `docs/screenshots/03-ui-create-edit-modal.png` | Controlled form validation, priority selector & local-to-UTC deadline picker |
| 4 | Search, Filter & Sort | `docs/screenshots/04-ui-search-filter.png` | Live search bar, status/overdue chips, priority filter & urgency sorting |
| 5 | Delete Confirmation & Status Error | `docs/screenshots/05-ui-validation-toast.png` | In-app delete modal & live `409 Conflict` toast on illegal status transitions |
| 6 | Swagger UI (`/docs`) | `docs/screenshots/06-swagger-docs.png` | Auto-generated OpenAPI 3 documentation for all 8 endpoints |
| 7 | Live API — CRUD Responses | `docs/screenshots/07-api-crud-test.png` | Real `POST 201`, `GET 200`, `PATCH 200`, `DELETE 204` HTTP responses |
| 8 | Live API — Error Envelopes | `docs/screenshots/08-api-error-tests.png` | Consistent JSON error format across `422`, `400`, `404`, `409` |
| 9 | Automated Tests (`pytest -v`) | `docs/screenshots/09-pytest-results.png` | All 13 unit & integration tests passing against isolated `tmp_path` storage |

### 1. Dashboard & List View (Light Mode)
Shows the main TaskFlow workspace with 4 interactive KPI summary cards (Total, In Progress, Completed with progress bar, Overdue), live API connection indicator, color-coded priority strips, quick-complete checkbox, and relative deadline chips.
![TaskFlow List View](docs/screenshots/01-ui-list-light.png)

### 2. Kanban Board View (Dark Mode)
Switches the same live task data into a 4-column status board (`To Do`, `In Progress`, `Done`, `Cancelled`) with persistent Light/Dark theme support saved in `localStorage`.
![TaskFlow Kanban Board Dark Mode](docs/screenshots/02-ui-board-dark.png)

### 3. Create & Edit Task Modal
Demonstrates the reusable Create/Edit modal with client + server validation, priority selection, optional description, and timezone-safe `datetime-local` ↔ UTC ISO conversion.
![Create and Edit Task Modal](docs/screenshots/03-ui-create-edit-modal.png)

### 4. Search, Filter & Sort Controls
Filters tasks live via FastAPI query parameters (`search`, `status`, `priority`, `overdue`, `sort_by`, `sort_order`) with numeric priority sorting and null-last deadline ordering.
![Search Filter and Sort](docs/screenshots/04-ui-search-filter.png)

### 5. Status Transition Guard & Delete Confirmation
Shows backend-enforced state-machine rules (`cancelled → done` blocked with `409 Conflict` toast) and the custom in-app delete confirmation modal.
![Status Guard and Delete Modal](docs/screenshots/05-ui-validation-toast.png)

### 6. FastAPI Swagger UI (`/docs`)
Auto-generated interactive API documentation built from Python type hints, Pydantic v2 schemas, `Query` bounds, and `Literal` enums.
![Swagger UI](docs/screenshots/06-swagger-docs.png)

### 7. Live API — CRUD Verification (`POST`, `GET`, `PATCH`, `DELETE`)
Real HTTP responses captured against `http://127.0.0.1:8000/api/v1/tasks` demonstrating task creation (`201 Created`), lookup (`200 OK`), partial update (`200 OK`), and deletion (`204 No Content`).
![Live API CRUD Verification](docs/screenshots/07-api-crud-test.png)

### 8. Live API — Error Handling Verification
Real error responses proving consistent error envelopes across validation errors (`422`), empty updates (`400`), missing task IDs (`404`), and illegal status transitions (`409`).
![Live API Error Verification](docs/screenshots/08-api-error-tests.png)

### 9. Automated Test Suite (`python -m pytest -v`)
All 13 automated tests (9 unit tests + 4 `TestClient` API integration tests) passing cleanly using isolated `tmp_path` storage without modifying `backend/data/tasks.json`.
![Pytest Results](docs/screenshots/09-pytest-results.png)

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
- **React frontend** with Light/Dark theme, **List & Kanban Board views**, clickable KPI summary cards, quick-complete toggle, create/edit & delete confirmation modals, toast notifications, and search/filter/sort controls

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

## Example API Request & Response

### Create Task — `POST /api/v1/tasks`

Request body:

```json
{
  "title": "Build TaskFlow API",
  "description": "FastAPI + Pydantic v2 + React",
  "priority": "high",
  "deadline": "2026-12-31T18:00:00Z"
}
```

Response (`201 Created`):

```json
{
  "id": "ac661b89-4375-4008-b6d4-714277c9389f",
  "title": "Build TaskFlow API",
  "description": "FastAPI + Pydantic v2 + React",
  "status": "todo",
  "priority": "high",
  "deadline": "2026-12-31T18:00:00+00:00",
  "created_at": "2026-12-29T05:55:30.616273+00:00",
  "updated_at": "2026-12-29T05:55:30.616273+00:00",
  "completed_at": null,
  "is_overdue": false
}
```

---

## Postman Testing Checklist

| # | Test Scenario | Expected Status |
|---|---|---|
| 1 | Create urgent overdue task (`POST /tasks`) | `201 Created` |
| 2 | Search & filter (`GET /tasks?search=bug&priority=urgent&overdue=true`) | `200 OK` |
| 3 | Sort & paginate (`GET /tasks?sort_by=priority&sort_order=desc&limit=5&offset=0`) | `200 OK` |
| 4 | Partial update & clear deadline (`PATCH /tasks/{id}` with `"deadline": null`) | `200 OK` |
| 5 | Status update to `cancelled` (`PATCH /tasks/{id}/status`) | `200 OK` |
| 6 | Illegal transition `cancelled → done` | `409 Conflict` |
| 7 | Empty update payload (`{}`) | `400 Bad Request` |
| 8 | Blank title + unknown field | `422 Unprocessable Entity` |
| 9 | Missing task ID (`GET /tasks/does-not-exist`) | `404 Not Found` |
| 10 | Delete task (`DELETE /tasks/{id}`) & repeat delete | `204 No Content`, then `404` |

---

## Key Concepts Demonstrated

- **Layered Architecture:** Strict separation across `routers`, `schemas`, `services`, `repositories`, `models`, `exception`, and `utils`
- **Pydantic v2 Validation:** `extra="forbid"`, `@field_validator`, `model_dump(exclude_unset=True)`, `from_attributes=True`, and `jsonable_encoder` for `422` error serialization
- **Concurrency & Persistence Safety:** `threading.RLock` around read-modify-write transactions and atomic file replacement (`NamedTemporaryFile` → `flush` → `fsync` → `os.replace`)
- **State Machine Design:** Declarative `ALLOWED_STATUS_TRANSITIONS` dictionary with O(1) set lookup and idempotent updates
- **Dependency Injection & Testing:** FastAPI `Depends(get_task_service)` paired with `app.dependency_overrides` and `pytest` `tmp_path` for isolated zero-side-effect tests
- **CORS & Full-Stack Integration:** `CORSMiddleware` configured for Vite dev origins, centralized React `fetch` client, and UTC ↔ local `datetime-local` handling

---

## Future Roadmap (GenAI Extensions)

Because the codebase is layered, AI features can be added cleanly as `app/services/ai_service.py` + `app/routers/ai.py` without modifying existing core layers:

1. **AI Subtask Breakdown** — turn a complex task title into actionable subtasks.
2. **Natural-Language Task Creation** — parse free text into validated `TaskCreate` JSON (`title`, `priority`, `deadline`).
3. **Daily Standup Summary** — summarize overdue, in-progress, and recently completed tasks.

---

## Author

- **Tushar Tale** — [@tushartale1905](https://github.com/tushartale1905)

## License

This project is open source for learning and portfolio use.
