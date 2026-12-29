from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.exception.handlers import (
    CorruptStorageError,
    EmptyUpdatePayloadError,
    InvalidStatusTransitionError,
    TaskNotFoundError,
)
from app.models.task import TaskPriority, TaskStatus
from app.repositories.json_storage import JSONStorage
from app.repositories.task_repository import TaskRepository
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.task_service import TaskService
from app.utils.helpers import ensure_utc, is_task_overdue, normalize_text, utc_now


@pytest.fixture
def service(tmp_path: Path) -> TaskService:
    storage = JSONStorage(tmp_path / "tasks.json")
    repository = TaskRepository(storage)
    return TaskService(repository)


# --- Utils tests ---

def test_normalize_text_collapses_whitespace() -> None:
    assert normalize_text("   Buy   milk \t now  ") == "Buy milk now"


def test_ensure_utc_converts_ist_and_naive_datetimes() -> None:
    ist = timezone(timedelta(hours=5, minutes=30))
    aware_ist = datetime(2026, 12, 30, 15, 30, tzinfo=ist)
    assert ensure_utc(aware_ist) == datetime(2026, 12, 30, 10, 0, tzinfo=timezone.utc)

    naive = datetime(2026, 12, 30, 10, 0)
    assert ensure_utc(naive).tzinfo == timezone.utc


def test_is_task_overdue_rules() -> None:
    now = utc_now()
    past = now - timedelta(hours=2)
    future = now + timedelta(hours=2)

    assert is_task_overdue(past, TaskStatus.TODO, now=now) is True
    assert is_task_overdue(past, TaskStatus.DONE, now=now) is False
    assert is_task_overdue(past, TaskStatus.CANCELLED, now=now) is False
    assert is_task_overdue(future, TaskStatus.TODO, now=now) is False
    assert is_task_overdue(None, TaskStatus.TODO, now=now) is False


# --- Schema tests ---

def test_task_create_rejects_blank_title_and_extra_fields() -> None:
    with pytest.raises(ValidationError):
        TaskCreate(title="   ")

    with pytest.raises(ValidationError):
        TaskCreate(title="Valid", extra_field="nope")  # type: ignore[call-arg]


# --- Storage tests ---

def test_corrupt_json_raises_corrupt_storage_error(tmp_path: Path) -> None:
    bad_file = tmp_path / "tasks.json"
    bad_file.write_text("{not valid json", encoding="utf-8")
    storage = JSONStorage(bad_file)

    with pytest.raises(CorruptStorageError):
        storage.read_all()


# --- Service CRUD & rules tests ---

def test_create_get_update_delete_lifecycle(service: TaskService) -> None:
    created = service.create_task(
        TaskCreate(title="  Write   tests  ", priority=TaskPriority.HIGH)
    )
    assert created.title == "Write tests"
    assert created.status == TaskStatus.TODO
    assert created.priority == TaskPriority.HIGH

    fetched = service.get_task(created.id)
    assert fetched.id == created.id

    updated = service.update_task(
        created.id, TaskUpdate(description="Added pytest", deadline=None)
    )
    assert updated.title == "Write tests"
    assert updated.description == "Added pytest"
    assert updated.deadline is None

    service.delete_task(created.id)
    with pytest.raises(TaskNotFoundError):
        service.get_task(created.id)


def test_empty_update_raises_error(service: TaskService) -> None:
    created = service.create_task(TaskCreate(title="Keep me"))
    with pytest.raises(EmptyUpdatePayloadError):
        service.update_task(created.id, TaskUpdate())


def test_status_transitions_and_completed_at(service: TaskService) -> None:
    task = service.create_task(TaskCreate(title="Track status"))

    done = service.update_status(task.id, TaskStatus.DONE)
    assert done.status == TaskStatus.DONE
    assert done.completed_at is not None

    # Idempotent status update preserves completed_at
    done_again = service.update_status(task.id, TaskStatus.DONE)
    assert done_again.completed_at == done.completed_at

    # Reopening clears completed_at
    reopened = service.update_status(task.id, TaskStatus.TODO)
    assert reopened.completed_at is None

    # Cancelled -> Done is forbidden
    service.update_status(task.id, TaskStatus.CANCELLED)
    with pytest.raises(InvalidStatusTransitionError):
        service.update_status(task.id, TaskStatus.DONE)


def test_search_filter_sort_and_pagination(service: TaskService) -> None:
    now = utc_now()
    service.create_task(TaskCreate(title="Low task", priority=TaskPriority.LOW))
    service.create_task(
        TaskCreate(
            title="Urgent API bug",
            description="Fix filter",
            priority=TaskPriority.URGENT,
            deadline=now - timedelta(days=1),
        )
    )
    service.create_task(
        TaskCreate(
            title="High feature",
            priority=TaskPriority.HIGH,
            deadline=now + timedelta(days=3),
        )
    )

    by_priority = service.list_tasks(sort_by="priority", sort_order="desc")
    assert [t.priority for t in by_priority.items] == [
        TaskPriority.URGENT,
        TaskPriority.HIGH,
        TaskPriority.LOW,
    ]

    # Dateless task always sorts last even in ascending deadline order
    by_deadline = service.list_tasks(sort_by="deadline", sort_order="asc")
    assert by_deadline.items[-1].deadline is None

    # Total counts ALL matches before slicing page
    page = service.list_tasks(limit=2, offset=0)
    assert page.total == 3
    assert len(page.items) == 2

    searched = service.list_tasks(search="FILTER")
    assert [t.title for t in searched.items] == ["Urgent API bug"]