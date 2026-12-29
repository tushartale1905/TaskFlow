from __future__ import annotations

import logging

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.models.task import TaskStatus

logger = logging.getLogger(__name__)


class TaskFlowException(Exception):
    """Base exception for all TaskFlow domain and storage errors."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code: str = "INTERNAL_ERROR",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class TaskNotFoundError(TaskFlowException):
    def __init__(self, task_id: str) -> None:
        super().__init__(
            message=f"Task with id '{task_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="TASK_NOT_FOUND",
        )


class InvalidStatusTransitionError(TaskFlowException):
    def __init__(self, current_status: TaskStatus, new_status: TaskStatus) -> None:
        super().__init__(
            message=(
                f"Cannot transition task status from "
                f"'{current_status.value}' to '{new_status.value}'."
            ),
            status_code=status.HTTP_409_CONFLICT,
            error_code="INVALID_STATUS_TRANSITION",
        )


class EmptyUpdatePayloadError(TaskFlowException):
    def __init__(self) -> None:
        super().__init__(
            message="At least one field must be provided to update a task.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="EMPTY_UPDATE_PAYLOAD",
        )


class StorageError(TaskFlowException):
    def __init__(
        self,
        message: str = "Failed to access task storage.",
        error_code: str = "STORAGE_ERROR",
    ) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error_code=error_code,
        )


class CorruptStorageError(StorageError):
    def __init__(self, message: str = "Task storage file is corrupted or invalid JSON.") -> None:
        super().__init__(
            message=message,
            error_code="CORRUPT_STORAGE",
        )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(TaskFlowException)
    async def taskflow_exception_handler(
        request: Request,
        exc: TaskFlowException,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.error_code,
                    "message": exc.message,
                }
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Request validation failed.",
                    "details": jsonable_encoder(exc.errors()),
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected internal error occurred.",
                }
            },
        )