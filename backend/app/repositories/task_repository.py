from __future__ import annotations

import threading

from app.exception.handlers import CorruptStorageError
from app.models.task import Task
from app.repositories.json_storage import JSONStorage


class TaskRepository:
    """Data-access layer for Task entities backed by JSONStorage."""

    def __init__(self, storage: JSONStorage) -> None:
        self._storage = storage
        self._lock = threading.RLock()

    def _read_tasks(self) -> list[Task]:
        records = self._storage.read_all()
        tasks: list[Task] = []
        for index, record in enumerate(records):
            if not isinstance(record, dict):
                raise CorruptStorageError(
                    f"Task record at index {index} must be a JSON object."
                )
            try:
                tasks.append(Task.from_dict(record))
            except (KeyError, ValueError, TypeError) as exc:
                raise CorruptStorageError(
                    f"Task record at index {index} is malformed: {exc}"
                ) from exc
        return tasks

    def _write_tasks(self, tasks: list[Task]) -> None:
        self._storage.write_all([task.to_dict() for task in tasks])

    def list_all(self) -> list[Task]:
        with self._lock:
            return self._read_tasks()

    def get_by_id(self, task_id: str) -> Task | None:
        with self._lock:
            for task in self._read_tasks():
                if task.id == task_id:
                    return task
            return None

    def create(self, task: Task) -> Task:
        with self._lock:
            tasks = self._read_tasks()
            tasks.append(task)
            self._write_tasks(tasks)
            return task

    def update(self, updated_task: Task) -> Task | None:
        with self._lock:
            tasks = self._read_tasks()
            for index, existing in enumerate(tasks):
                if existing.id == updated_task.id:
                    tasks[index] = updated_task
                    self._write_tasks(tasks)
                    return updated_task
            return None

    def delete(self, task_id: str) -> bool:
        with self._lock:
            tasks = self._read_tasks()
            remaining = [task for task in tasks if task.id != task_id]
            if len(remaining) == len(tasks):
                return False
            self._write_tasks(remaining)
            return True