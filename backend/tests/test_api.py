from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.repositories.json_storage import JSONStorage
from app.repositories.task_repository import TaskRepository
from app.routers.tasks import get_task_service
from app.services.task_service import TaskService

BASE_URL = "/api/v1/tasks"


@pytest.fixture
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    test_service = TaskService(TaskRepository(JSONStorage(tmp_path / "tasks.json")))
    app.dependency_overrides[get_task_service] = lambda: test_service
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_full_crud_http_lifecycle(client: TestClient) -> None:
    # Create
    create_res = client.post(
        BASE_URL,
        json={"title": "Ship TaskFlow", "priority": "high"},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    task_id = created["id"]
    assert created["status"] == "todo"
    assert created["priority"] == "high"

    # Read single
    get_res = client.get(f"{BASE_URL}/{task_id}")
    assert get_res.status_code == 200
    assert get_res.json()["title"] == "Ship TaskFlow"

    # Partial update
    patch_res = client.patch(
        f"{BASE_URL}/{task_id}",
        json={"description": "All layers wired"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["description"] == "All layers wired"
    assert patch_res.json()["title"] == "Ship TaskFlow"

    # Delete
    del_res = client.delete(f"{BASE_URL}/{task_id}")
    assert del_res.status_code == 204
    assert del_res.text == ""

    # Confirm 404 after delete
    missing_res = client.get(f"{BASE_URL}/{task_id}")
    assert missing_res.status_code == 404
    assert missing_res.json()["error"]["code"] == "TASK_NOT_FOUND"


def test_filter_search_sort_and_pagination(client: TestClient) -> None:
    client.post(BASE_URL, json={"title": "Low item", "priority": "low"})
    client.post(
        BASE_URL,
        json={
            "title": "Urgent API bug",
            "priority": "urgent",
            "deadline": "2025-01-01T10:00:00Z",
        },
    )

    res = client.get(
        BASE_URL,
        params={"search": "bug", "priority": "urgent", "overdue": True},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 1
    assert data["items"][0]["title"] == "Urgent API bug"

    sorted_res = client.get(
        BASE_URL,
        params={"sort_by": "priority", "sort_order": "desc", "limit": 1, "offset": 0},
    )
    assert sorted_res.status_code == 200
    sorted_data = sorted_res.json()
    assert sorted_data["total"] == 2
    assert len(sorted_data["items"]) == 1
    assert sorted_data["items"][0]["priority"] == "urgent"


def test_error_responses(client: TestClient) -> None:
    # 422 validation error (blank title + unknown field)
    bad_res = client.post(
        BASE_URL,
        json={"title": "   ", "unknown_field": 123},
    )
    assert bad_res.status_code == 422
    assert bad_res.json()["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(bad_res.json()["error"]["details"], list)

    # 422 query bound violation
    bad_query = client.get(BASE_URL, params={"limit": 500})
    assert bad_query.status_code == 422

    # Create a task to test 400 and 409
    task_id = client.post(BASE_URL, json={"title": "Edge cases"}).json()["id"]

    # 400 empty update
    empty_res = client.patch(f"{BASE_URL}/{task_id}", json={})
    assert empty_res.status_code == 400
    assert empty_res.json()["error"]["code"] == "EMPTY_UPDATE_PAYLOAD"

    # Cancel -> Done = 409 conflict
    assert client.patch(f"{BASE_URL}/{task_id}/status", json={"status": "cancelled"}).status_code == 200
    conflict_res = client.patch(f"{BASE_URL}/{task_id}/status", json={"status": "done"})
    assert conflict_res.status_code == 409
    assert conflict_res.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"