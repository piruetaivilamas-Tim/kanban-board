import asyncio
import os
import re
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
MAIN_DATABASE_URL = os.environ.get("DATABASE_URL")

if not TEST_DATABASE_URL:
    raise RuntimeError(
        "TEST_DATABASE_URL must be configured in the local environment before testing."
    )


def _database_name(database_url: str) -> str:
    database_name = make_url(database_url).database
    if not database_name:
        raise RuntimeError("Test database URL must include a database name.")
    return database_name


def _validate_test_database_url() -> None:
    test_database_name = _database_name(TEST_DATABASE_URL)
    if "test" not in test_database_name.lower():
        raise RuntimeError(
            "Refusing to run destructive test setup against a database "
            "whose name does not contain 'test'."
        )

    if MAIN_DATABASE_URL and make_url(MAIN_DATABASE_URL) == make_url(TEST_DATABASE_URL):
        raise RuntimeError("TEST_DATABASE_URL must not match DATABASE_URL.")


_validate_test_database_url()

# Importing the app after this assignment prevents any missed override from
# opening the development or production database during tests.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DEBUG", "false")

import app.models  # noqa: E402, F401
from app.database import Base, engine, get_db  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402

UserFactory = Callable[..., Awaitable[dict[str, Any]]]
SAFE_DATABASE_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.run_until_complete(engine.dispose())
    loop.close()


async def _ensure_test_database_exists() -> None:
    test_url = make_url(TEST_DATABASE_URL)
    database_name = _database_name(TEST_DATABASE_URL)
    if not SAFE_DATABASE_NAME.fullmatch(database_name):
        raise RuntimeError("Test database name must be a safe SQL identifier.")

    admin_engine = create_async_engine(
        test_url.set(database="postgres"),
        isolation_level="AUTOCOMMIT",
    )
    try:
        async with admin_engine.connect() as connection:
            exists = await connection.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :database_name"),
                {"database_name": database_name},
            )
            if not exists:
                await connection.execute(text(f'CREATE DATABASE "{database_name}"'))
    finally:
        await admin_engine.dispose()


@pytest_asyncio.fixture(scope="session", autouse=True)
async def test_database():
    await _ensure_test_database_exists()
    yield


@pytest_asyncio.fixture(autouse=True)
async def db_session(test_database):
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with engine.connect() as connection:
        transaction = await connection.begin()
        session = AsyncSession(
            bind=connection,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )

        async def override_get_db():
            yield session

        fastapi_app.dependency_overrides[get_db] = override_get_db

        try:
            yield session
        finally:
            fastapi_app.dependency_overrides.pop(get_db, None)
            await session.close()
            if transaction.is_active:
                await transaction.rollback()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def client(db_session):
    transport = httpx.ASGITransport(app=fastapi_app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as test_client:
        yield test_client


@pytest_asyncio.fixture
async def concurrent_client(db_session):
    fastapi_app.dependency_overrides.pop(get_db, None)
    transport = httpx.ASGITransport(app=fastapi_app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as test_client:
        yield test_client


@pytest_asyncio.fixture
async def create_user(client: httpx.AsyncClient) -> UserFactory:
    async def _create_user(
        email: str,
        *,
        password: str = "pass1234",
        name: str | None = None,
    ) -> dict[str, Any]:
        register_response = await client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "name": name or email.split("@")[0],
            },
        )
        assert register_response.status_code == 201, register_response.text

        login_response = await client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login_response.status_code == 200, login_response.text

        token = login_response.json()["access_token"]
        return {
            **register_response.json(),
            "headers": {"Authorization": f"Bearer {token}"},
            "password": password,
        }

    return _create_user
