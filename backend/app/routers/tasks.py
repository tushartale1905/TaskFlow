from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, Query, Response
from fastapi import status as http_status

from app.config import TASKS_FILE
from app.models.task import TaskPriority, TaskStatus
from app.repositories.json_storage import JSONStorage
from app.repositories.task_repository import TaskRepository
from app.schemas.task import (
    TaskCreate,
    TaskListResponse,
    TaskResponse,
    TaskStatusUpdate,
    TaskUpdate,
)
from app.services.task_service import SortField, SortOrder, TaskService

router = APIRouter(prefix="/tasks", tags=["Tasks"])

# Shared singletons so all request threads share the SAME RLock instances
_storage = JSONStorage(TASKS_FILE)
_repository = TaskRepository(_storage)
_service = TaskService(_repository)


def get_task_service() -> TaskService:
    return _service


@router.post(
    "",
    response_model=TaskResponse,
    status_code=http_status.HTTP_201_CREATED,
    summary="Create a new task",
)
def create_task(
    payload: TaskCreate,
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    return service.create_task(payload)


@router.get(
    "",
    response_model=TaskListResponse,
    summary="List tasks with search, filtering, sorting, and pagination",
)
def list_tasks(
    search: str | None = Query(default=None, max_length=120, description="Search in title and description"),
    status: TaskStatus | None = Query(default=None, description="Filter by task status"),
    priority: TaskPriority | None = Query(default=None, description="Filter by task priority"),
    overdue: bool | None = Query(default=None, description="Filter overdue tasks (true/false)"),
    due_before: datetime | None = Query(default=None, description="Tasks with deadline on or before this ISO timestamp"),
    due_after: datetime | None = Query(default=None, description="Tasks with deadline on or after this ISO timestamp"),
    sort_by: SortField = Query(default="created_at", description="Field to sort by"),
    sort_order: SortOrder = Query(default="desc", description="Sort direction"),
    limit: int = Query(default=20, ge=1, le=100, description="Max items per page"),
    offset: int = Query(default=0, ge=0, description="Items to skip"),
    service: TaskService = Depends(get_task_service),
) -> TaskListResponse:
    return service.list_tasks(
        search=search,
        status=status,
        priority=priority,
        overdue=overdue,
        due_before=due_before,
        due_after=due_after,
        sort_by=sort_by,
        sort_order=sort_order,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Get a single task by ID",
)
def get_task(
    task_id: str,
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    return service.get_task(task_id)


@router.patch(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Partially update a task",
)
def update_task(
    task_id: str,
    payload: TaskUpdate,
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    return service.update_task(task_id, payload)


@router.patch(
    "/{task_id}/status",
    response_model=TaskResponse,
    summary="Update only a task's status",
)
def update_task_status(
    task_id: str,
    payload: TaskStatusUpdate,
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    return service.update_status(task_id, payload.status)


@router.delete(
    "/{task_id}",
    status_code=http_status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Delete a task",
)
def delete_task(
    task_id: str,
    service: TaskService = Depends(get_task_service),
) -> Response:
    service.delete_task(task_id)
    return Response(status_code=http_status.HTTP_204_NO_CONTENT)