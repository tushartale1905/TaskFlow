from __future__ import annotations

import json
import os
import tempfile
import threading
from pathlib import Path
from typing import Any

from app.exception.handlers import CorruptStorageError, StorageError


class JSONStorage:
    """Thread-safe JSON array storage with atomic writes."""

    def __init__(self, file_path: Path) -> None:
        self.file_path = file_path
        self._lock = threading.RLock()

    def _ensure_storage_exists(self) -> None:
        try:
            self.file_path.parent.mkdir(parents=True, exist_ok=True)
            if not self.file_path.exists():
                self.file_path.write_text("[]", encoding="utf-8")
        except OSError as exc:
            raise StorageError(f"Could not initialize storage file: {exc}") from exc

    def read_all(self) -> list[dict[str, Any]]:
        with self._lock:
            self._ensure_storage_exists()
            try:
                raw = self.file_path.read_text(encoding="utf-8")
            except OSError as exc:
                raise StorageError(f"Failed to read storage file: {exc}") from exc

            if not raw.strip():
                return []

            try:
                data = json.loads(raw)
            except json.JSONDecodeError as exc:
                raise CorruptStorageError(
                    f"Storage file contains invalid JSON: {exc.msg}"
                ) from exc

            if not isinstance(data, list):
                raise CorruptStorageError("Storage root must be a JSON array.")

            return data

    def write_all(self, records: list[dict[str, Any]]) -> None:
        with self._lock:
            self._ensure_storage_exists()
            tmp_path: Path | None = None
            try:
                with tempfile.NamedTemporaryFile(
                    mode="w",
                    encoding="utf-8",
                    dir=self.file_path.parent,
                    suffix=".tmp",
                    delete=False,
                ) as tmp_file:
                    tmp_path = Path(tmp_file.name)
                    json.dump(records, tmp_file, indent=2, ensure_ascii=False)
                    tmp_file.flush()
                    os.fsync(tmp_file.fileno())

                os.replace(tmp_path, self.file_path)
            except (OSError, TypeError) as exc:
                if tmp_path is not None and tmp_path.exists():
                    tmp_path.unlink(missing_ok=True)
                raise StorageError(f"Failed to write storage file: {exc}") from exc