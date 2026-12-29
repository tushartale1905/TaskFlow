from __future__ import annotations

from datetime import datetime
from typing import Literal

from app.exception.handlers import (
    EmptyUpdatePayloadError,
    InvalidStatusTransitionError,
    TaskNotFoundError,
)
from app.models.task import Task, TaskPriority, TaskStatus
from app.repositories.task_repository import TaskRepository
from app.schemas.task import TaskCreate, TaskListResponse, TaskResponse, TaskUpdate
from app.utils.helpers import (
    ensure_utc,
    generate_task_id,
    is_task_overdue,
    normalize_text,
    utc_now,
)

SortField = Literal["created_at", "updated_at", "deadline", "priority", "title"]
SortOrder = Literal["asc", "desc"]

ALLOWED_STATUS_TRANSITIONS: dict[TaskStatus, set[TaskStatus]] = {
    TaskStatus.TODO: {
        TaskStatus.IN_PROGRESS,
        TaskStatus.DONE,
        TaskStatus.CANCELLED,
    },
    TaskStatus.IN_PROGRESS: {
        TaskStatus.TODO,
        TaskStatus.DONE,
        TaskStatus.CANCELLED,
    },
    TaskStatus.DONE: {
        TaskStatus.TODO,
        TaskStatus.IN_PROGRESS,
    },
    TaskStatus.CANCELLED: {
        TaskStatus.TODO,
    },
}

PRIORITY_RANK: dict[TaskPriority, int] = {
    TaskPriority.LOW: 1,
    TaskPriority.MEDIUM: 2,
    TaskPriority.HIGH: 3,
    TaskPriority.URGENT: 4,
}


class TaskService:
    """Business-logic layer orchestrating task operations."""

    def __init__(self, repository: TaskRepository) -> None:
        self._repository = repository

    def _to_response(self, task: Task, now: datetime | None = None) -> TaskResponse:
        return TaskResponse(
            id=task.id,
            title=task.title,
            description=task.description,
            status=task.status,
            priority=task.priority,
            deadline=task.deadline,
            created_at=task.created_at,
            updated_at=task.updated_at,
            completed_at=task.completed_at,
            is_overdue=is_task_overdue(task.deadline, task.status, now=now),
        )

    def _validate_status_transition(
        self,
        current_status: TaskStatus,
        new_status: TaskStatus,
    ) -> None:
        if new_status == current_status:
            return
        allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, set())
        if new_status not in allowed:
            raise InvalidStatusTransitionError(current_status, new_status)

    def _resolve_completed_at(
        self,
        current_status: TaskStatus,
        new_status: TaskStatus,
        current_completed_at: datetime | None,
        now: datetime,
    ) -> datetime | None:
        if new_status == TaskStatus.DONE and current_status != TaskStatus.DONE:
            return now
        if new_status != TaskStatus.DONE and current_status == TaskStatus.DONE:
            return None
        return current_completed_at

    def _sort_tasks(
        self,
        tasks: list[Task],
        sort_by: SortField,
        sort_order: SortOrder,
    ) -> list[Task]:
        reverse = sort_order == "desc"

        if sort_by == "deadline":
            with_deadline = [t for t in tasks if t.deadline is not None]
            without_deadline = [t for t in tasks if t.deadline is None]
            with_deadline.sort(
                key=lambda t: ensure_utc(t.deadline),  # type: ignore[arg-type]
                reverse=reverse,
            )
            return with_deadline + without_deadline

        if sort_by == "priority":
            return sorted(tasks, key=lambda t: PRIORITY_RANK[t.priority], reverse=reverse)
        if sort_by == "title":
            return sorted(tasks, key=lambda t: t.title.lower(), reverse=reverse)
        if sort_by == "updated_at":
            return sorted(tasks, key=lambda t: ensure_utc(t.updated_at), reverse=reverse)
        return sorted(tasks, key=lambda t: ensure_utc(t.created_at), reverse=reverse)

    def create_task(self, payload: TaskCreate) -> TaskResponse:
        now = utc_now()
        task = Task(
            id=generate_task_id(),
            title=payload.title,
            description=payload.description,
            status=TaskStatus.TODO,
            priority=payload.priority,
            deadline=payload.deadline,
            created_at=now,
            updated_at=now,
            completed_at=None,
        )
        saved = self._repository.create(task)
        return self._to_response(saved, now=now)

    def get_task(self, task_id: str) -> TaskResponse:
        task = self._repository.get_by_id(task_id)
        if task is None:
            raise TaskNotFoundError(task_id)
        return self._to_response(task)

    def list_tasks(
        self,
        search: str | None = None,
        status: TaskStatus | None = None,
        priority: TaskPriority | None = None,
        overdue: bool | None = None,
        due_before: datetime | None = None,
        due_after: datetime | None = None,
        sort_by: SortField = "created_at",
        sort_order: SortOrder = "desc",
        limit: int = 20,
        offset: int = 0,
    ) -> TaskListResponse:
        now = utc_now()
        tasks = self._repository.list_all()

        query = normalize_text(search).lower() if search else None
        due_before_utc = ensure_utc(due_before) if due_before is not None else None
        due_after_utc = ensure_utc(due_after) if due_after is not None else None

        filtered: list[Task] = []
        for task in tasks:
            if status is not None and task.status != status:
                continue
            if priority is not None and task.priority != priority:
                continue
            if query:
                haystack = f"{task.title} {task.description or ''}".lower()
                if query not in haystack:
                    continue
            if overdue is not None:
                if is_task_overdue(task.deadline, task.status, now=now) != overdue:
                    continue
            if due_before_utc is not None:
                if task.deadline is None or ensure_utc(task.deadline) > due_before_utc:
                    continue
            if due_after_utc is not None:
                if task.deadline is None or ensure_utc(task.deadline) < due_after_utc:
                    continue
            filtered.append(task)

        sorted_tasks = self._sort_tasks(filtered, sort_by=sort_by, sort_order=sort_order)
        total = len(sorted_tasks)
        page = sorted_tasks[offset : offset + limit]
        items = [self._to_response(task, now=now) for task in page]

        return TaskListResponse(
            items=items,
            total=total,
            limit=limit,
            offset=offset,
        )

    def update_task(self, task_id: str, payload: TaskUpdate) -> TaskResponse:
        existing = self._repository.get_by_id(task_id)
        if existing is None:
            raise TaskNotFoundError(task_id)

        updates = payload.model_dump(exclude_unset=True)
        for non_null_field in ("title", "status", "priority"):
            if non_null_field in updates and updates[non_null_field] is None:
                updates.pop(non_null_field)

        if not updates:
            raise EmptyUpdatePayloadError()

        new_status = updates.get("status", existing.status)
        self._validate_status_transition(existing.status, new_status)

        now = utc_now()
        new_completed_at = self._resolve_completed_at(
            existing.status,
            new_status,
            existing.completed_at,
            now,
        )

        updated_task = Task(
            id=existing.id,
            title=updates.get("title", existing.title),
            description=updates.get("description", existing.description),
            status=new_status,
            priority=updates.get("priority", existing.priority),
            deadline=updates.get("deadline", existing.deadline),
            created_at=existing.created_at,
            updated_at=now,
            completed_at=new_completed_at,
        )
        saved = self._repository.update(updated_task)
        if saved is None:
            raise TaskNotFoundError(task_id)
        return self._to_response(saved, now=now)

    def update_status(self, task_id: str, new_status: TaskStatus) -> TaskResponse:
        return self.update_task(task_id, TaskUpdate(status=new_status))

    def delete_task(self, task_id: str) -> None:
        deleted = self._repository.delete(task_id)
        if not deleted:
            raise TaskNotFoundError(task_id)