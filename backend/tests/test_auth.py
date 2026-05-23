from datetime import datetime, timedelta, timezone

import httpx
import pytest
from jose import jwt

from app.config import settings


@pytest.mark.asyncio
async def test_swagger_and_openapi_expose_backend_endpoints(client: httpx.AsyncClient):
    docs_response = await client.get("/api/docs")
    assert docs_response.status_code == 200

    openapi_response = await client.get("/api/openapi.json")
    assert openapi_response.status_code == 200

    paths = openapi_response.json()["paths"]
    expected_paths = {
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/me",
        "/api/v1/boards",
        "/api/v1/boards/{board_id}",
        "/api/v1/boards/{board_id}/members",
        "/api/v1/boards/{board_id}/members/{user_id}",
        "/api/v1/boards/{board_id}/columns",
        "/api/v1/boards/{board_id}/columns/{column_id}",
        "/api/v1/boards/{board_id}/columns/{column_id}/tasks",
        "/api/v1/boards/{board_id}/tasks/{task_id}",
        "/api/v1/boards/{board_id}/tasks/{task_id}/assignees",
        "/api/v1/boards/{board_id}/tasks/{task_id}/assignees/{user_id}",
        "/api/v1/boards/{board_id}/tasks/{task_id}/tags",
        "/api/v1/boards/{board_id}/tasks/{task_id}/tags/{tag_id}",
        "/api/v1/boards/{board_id}/tags",
        "/api/v1/boards/{board_id}/tags/seed",
        "/api/v1/boards/{board_id}/tags/{tag_id}",
        "/api/v1/notifications",
        "/api/v1/notifications/{id}/read",
        "/api/v1/notifications/read-all",
    }
    assert expected_paths.issubset(paths)


@pytest.mark.asyncio
async def test_register_login_and_get_me(client: httpx.AsyncClient):
    payload = {
        "email": "owner@example.com",
        "password": "pass1234",
        "name": "Owner",
    }
    register_response = await client.post("/api/v1/auth/register", json=payload)
    assert register_response.status_code == 201
    registered_user = register_response.json()
    assert registered_user["email"] == payload["email"]
    assert registered_user["name"] == payload["name"]
    assert "password" not in registered_user

    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert login_response.status_code == 200
    token = login_response.json()["access_token"]

    me_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_response.status_code == 200
    assert me_response.json()["id"] == registered_user["id"]


@pytest.mark.asyncio
async def test_register_rejects_duplicate_email_with_400(client: httpx.AsyncClient):
    payload = {
        "email": "duplicate@example.com",
        "password": "pass1234",
        "name": "Duplicate",
    }
    first_response = await client.post("/api/v1/auth/register", json=payload)
    duplicate_response = await client.post("/api/v1/auth/register", json=payload)

    assert first_response.status_code == 201
    assert duplicate_response.status_code == 400
    assert duplicate_response.json() == {"detail": "Email already registered"}


@pytest.mark.asyncio
async def test_login_rejects_wrong_password_with_401(
    client: httpx.AsyncClient,
    create_user,
):
    user = await create_user("wrong-password@example.com")

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "wrong-password"},
    )

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}


@pytest.mark.asyncio
async def test_me_rejects_missing_token_with_401(client: httpx.AsyncClient):
    response = await client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated"}


@pytest.mark.asyncio
async def test_me_rejects_expired_token_with_401(
    client: httpx.AsyncClient,
    create_user,
):
    user = await create_user("expired@example.com")

    expired_token = jwt.encode(
        {
            "sub": user["id"],
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    expired_token_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired_token_response.status_code == 401
    assert expired_token_response.json() == {"detail": "Token expired"}


@pytest.mark.asyncio
async def test_me_rejects_token_with_non_uuid_subject_with_401(
    client: httpx.AsyncClient,
):
    invalid_subject_token = jwt.encode(
        {
            "sub": "not-a-uuid",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {invalid_subject_token}"},
    )

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid token"}
