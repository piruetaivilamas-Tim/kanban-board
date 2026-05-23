from uuid import uuid4

import httpx
import pytest


async def create_board(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    name: str = "Delivery",
) -> dict:
    response = await client.post(
        "/api/v1/boards",
        json={"name": name},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


async def invite_board_member(
    client: httpx.AsyncClient,
    board_id: str,
    owner_headers: dict[str, str],
    email: str,
) -> httpx.Response:
    return await client.post(
        f"/api/v1/boards/{board_id}/members",
        json={"email": email},
        headers=owner_headers,
    )


async def create_column(
    client: httpx.AsyncClient,
    board_id: str,
    headers: dict[str, str],
    name: str,
) -> dict:
    response = await client.post(
        f"/api/v1/boards/{board_id}/columns",
        json={"name": name},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


async def create_task(
    client: httpx.AsyncClient,
    board_id: str,
    column_id: str,
    headers: dict[str, str],
    title: str,
) -> dict:
    response = await client.post(
        f"/api/v1/boards/{board_id}/columns/{column_id}/tasks",
        json={"title": title},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.asyncio
async def test_board_crud_invite_and_member_permissions(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("owner@example.com", name="Board Owner")
    member = await create_user("member@example.com", name="Board Member")
    outsider = await create_user("outsider@example.com", name="Outsider")

    create_response = await client.post(
        "/api/v1/boards",
        json={"name": "Delivery"},
        headers=owner["headers"],
    )
    assert create_response.status_code == 201
    board = create_response.json()

    owner_boards_response = await client.get(
        "/api/v1/boards",
        headers=owner["headers"],
    )
    assert owner_boards_response.status_code == 200
    assert [item["id"] for item in owner_boards_response.json()] == [board["id"]]
    assert owner_boards_response.json()[0]["columns_count"] == 0
    assert owner_boards_response.json()[0]["tasks_count"] == 0
    assert owner_boards_response.json()[0]["members_count"] == 1

    get_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert get_response.status_code == 200
    assert get_response.json()["columns"] == []

    update_response = await client.patch(
        f"/api/v1/boards/{board['id']}",
        json={"name": "Delivery Updated"},
        headers=owner["headers"],
    )
    assert update_response.status_code == 200
    assert update_response.json()["name"] == "Delivery Updated"

    invite_response = await client.post(
        f"/api/v1/boards/{board['id']}/members",
        json={"email": member["email"]},
        headers=owner["headers"],
    )
    assert invite_response.status_code == 201
    assert invite_response.json()["user_id"] == member["id"]
    assert invite_response.json()["role"] == "member"

    member_get_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=member["headers"],
    )
    assert member_get_response.status_code == 200

    outsider_get_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=outsider["headers"],
    )
    assert outsider_get_response.status_code == 403

    member_delete_response = await client.delete(
        f"/api/v1/boards/{board['id']}",
        headers=member["headers"],
    )
    assert member_delete_response.status_code == 403

    remove_member_response = await client.delete(
        f"/api/v1/boards/{board['id']}/members/{member['id']}",
        headers=owner["headers"],
    )
    assert remove_member_response.status_code == 204

    removed_member_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=member["headers"],
    )
    assert removed_member_response.status_code == 403

    delete_response = await client.delete(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert delete_response.status_code == 204

    deleted_board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert deleted_board_response.status_code == 404


@pytest.mark.asyncio
async def test_missing_board_returns_404(client: httpx.AsyncClient, create_user):
    owner = await create_user("owner404@example.com")

    response = await client.get(
        f"/api/v1/boards/{uuid4()}",
        headers=owner["headers"],
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_non_member_cannot_get_board_with_403(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("non-member-owner@example.com")
    outsider = await create_user("non-member-outsider@example.com")
    board = await create_board(client, owner["headers"], "Private Board")

    response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=outsider["headers"],
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "You do not have access to this board"}


@pytest.mark.asyncio
async def test_list_boards_returns_accurate_counts_without_fan_out(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("count-owner@example.com")
    first_member = await create_user("count-first-member@example.com")
    second_member = await create_user("count-second-member@example.com")
    board = await create_board(client, owner["headers"], "Counted Board")
    empty_board = await create_board(client, owner["headers"], "Empty Board")

    for member in (first_member, second_member):
        response = await invite_board_member(
            client, board["id"], owner["headers"], member["email"]
        )
        assert response.status_code == 201

    first_column = await create_column(
        client, board["id"], owner["headers"], "Todo"
    )
    second_column = await create_column(
        client, board["id"], owner["headers"], "Doing"
    )
    await create_task(
        client, board["id"], first_column["id"], owner["headers"], "First"
    )
    await create_task(
        client, board["id"], first_column["id"], owner["headers"], "Second"
    )
    await create_task(
        client, board["id"], second_column["id"], owner["headers"], "Third"
    )

    owner_response = await client.get("/api/v1/boards", headers=owner["headers"])
    assert owner_response.status_code == 200
    owner_boards = {item["id"]: item for item in owner_response.json()}
    assert owner_boards[board["id"]]["columns_count"] == 2
    assert owner_boards[board["id"]]["tasks_count"] == 3
    assert owner_boards[board["id"]]["members_count"] == 3
    assert owner_boards[empty_board["id"]]["columns_count"] == 0
    assert owner_boards[empty_board["id"]]["tasks_count"] == 0
    assert owner_boards[empty_board["id"]]["members_count"] == 1

    member_response = await client.get(
        "/api/v1/boards", headers=first_member["headers"]
    )
    assert member_response.status_code == 200
    member_boards = member_response.json()
    assert len(member_boards) == 1
    assert member_boards[0]["id"] == board["id"]
    assert member_boards[0]["columns_count"] == 2
    assert member_boards[0]["tasks_count"] == 3
    assert member_boards[0]["members_count"] == 3


@pytest.mark.asyncio
async def test_board_member_cannot_delete_owner_only_board_with_403(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("delete-owner@example.com")
    member = await create_user("delete-member@example.com")
    board = await create_board(client, owner["headers"], "Owner Delete")
    invite_response = await invite_board_member(
        client, board["id"], owner["headers"], member["email"]
    )
    assert invite_response.status_code == 201

    response = await client.delete(
        f"/api/v1/boards/{board['id']}",
        headers=member["headers"],
    )

    assert response.status_code == 403
    assert response.json() == {
        "detail": "Only the board owner can perform this action"
    }


@pytest.mark.asyncio
async def test_board_member_cannot_patch_owner_only_board_with_403(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("patch-owner@example.com")
    member = await create_user("patch-member@example.com")
    board = await create_board(client, owner["headers"], "Owner Patch")
    invite_response = await invite_board_member(
        client, board["id"], owner["headers"], member["email"]
    )
    assert invite_response.status_code == 201

    response = await client.patch(
        f"/api/v1/boards/{board['id']}",
        json={"name": "Member Patch"},
        headers=member["headers"],
    )

    assert response.status_code == 403
    assert response.json() == {
        "detail": "Only the board owner can perform this action"
    }


@pytest.mark.asyncio
async def test_invite_rejects_existing_board_member_with_400(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("invite-owner@example.com")
    member = await create_user("invite-member@example.com")
    board = await create_board(client, owner["headers"], "Duplicate Invite")
    first_response = await invite_board_member(
        client, board["id"], owner["headers"], member["email"]
    )
    duplicate_response = await invite_board_member(
        client, board["id"], owner["headers"], member["email"]
    )

    assert first_response.status_code == 201
    assert duplicate_response.status_code == 400
    assert duplicate_response.json() == {
        "detail": "User is already a member of this board"
    }


@pytest.mark.asyncio
async def test_remove_member_clears_task_assignments_in_that_board(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("cleanup-owner@example.com")
    member = await create_user("cleanup-member@example.com")
    board = await create_board(client, owner["headers"], "Cleanup Board")
    invite_response = await invite_board_member(
        client, board["id"], owner["headers"], member["email"]
    )
    column = await create_column(client, board["id"], owner["headers"], "Doing")
    task = await create_task(
        client, board["id"], column["id"], owner["headers"], "Assigned Task"
    )
    assignee_response = await client.post(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}/assignees",
        json={"user_id": member["id"]},
        headers=owner["headers"],
    )

    remove_response = await client.delete(
        f"/api/v1/boards/{board['id']}/members/{member['id']}",
        headers=owner["headers"],
    )
    board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )

    assert invite_response.status_code == 201
    assert assignee_response.status_code == 201
    assert remove_response.status_code == 204
    assert remove_response.content == b""
    assert board_response.status_code == 200
    board_task = board_response.json()["columns"][0]["tasks"][0]
    assert board_task["id"] == task["id"]
    assert board_task["assignees"] == []
