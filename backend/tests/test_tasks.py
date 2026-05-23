import asyncio
from uuid import uuid4

import httpx
import pytest


async def create_board(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    name: str = "Product",
) -> dict:
    response = await client.post(
        "/api/v1/boards",
        json={"name": name},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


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


async def create_authenticated_user(
    client: httpx.AsyncClient, email: str
) -> dict:
    register_response = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "pass1234", "name": "Owner"},
    )
    assert register_response.status_code == 201, register_response.text

    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "pass1234"},
    )
    assert login_response.status_code == 200, login_response.text

    return {
        **register_response.json(),
        "headers": {
            "Authorization": f"Bearer {login_response.json()['access_token']}"
        },
    }


@pytest.mark.asyncio
async def test_task_crud_move_and_sequential_positions(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("task-owner@example.com")
    board = await create_board(client, owner["headers"])
    todo = await create_column(client, board["id"], owner["headers"], "Todo")
    done = await create_column(client, board["id"], owner["headers"], "Done")
    archive = await create_column(
        client, board["id"], owner["headers"], "Archive"
    )

    update_column_response = await client.patch(
        f"/api/v1/boards/{board['id']}/columns/{todo['id']}",
        json={"name": "Backlog"},
        headers=owner["headers"],
    )
    assert update_column_response.status_code == 200
    assert update_column_response.json()["name"] == "Backlog"

    delete_column_response = await client.delete(
        f"/api/v1/boards/{board['id']}/columns/{archive['id']}",
        headers=owner["headers"],
    )
    assert delete_column_response.status_code == 204

    first = await create_task(
        client, board["id"], todo["id"], owner["headers"], "Spec API"
    )
    second = await create_task(
        client, board["id"], todo["id"], owner["headers"], "Write API"
    )
    third = await create_task(
        client, board["id"], done["id"], owner["headers"], "Ship API"
    )
    assert [first["position"], second["position"], third["position"]] == [1, 2, 1]

    update_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{first['id']}",
        json={"title": "Spec endpoints", "description": "HTTP contract"},
        headers=owner["headers"],
    )
    assert update_response.status_code == 200
    assert update_response.json()["title"] == "Spec endpoints"

    move_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{second['id']}",
        json={"column_id": done["id"], "position": 1},
        headers=owner["headers"],
    )
    assert move_response.status_code == 200
    assert move_response.json()["column_id"] == done["id"]
    assert move_response.json()["position"] == 1

    board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert board_response.status_code == 200
    columns = {column["id"]: column["tasks"] for column in board_response.json()["columns"]}
    assert [(task["id"], task["position"]) for task in columns[todo["id"]]] == [
        (first["id"], 1)
    ]
    assert [(task["id"], task["position"]) for task in columns[done["id"]]] == [
        (second["id"], 1),
        (third["id"], 2),
    ]

    delete_response = await client.delete(
        f"/api/v1/boards/{board['id']}/tasks/{second['id']}",
        headers=owner["headers"],
    )
    assert delete_response.status_code == 204

    after_delete_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    after_delete_columns = {
        column["id"]: column["tasks"]
        for column in after_delete_response.json()["columns"]
    }
    assert [(task["id"], task["position"]) for task in after_delete_columns[done["id"]]] == [
        (third["id"], 1)
    ]


@pytest.mark.asyncio
async def test_patch_task_description_can_be_cleared_without_overwriting_on_title_patch(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("description-patch-owner@example.com")
    board = await create_board(client, owner["headers"], "Description Patch")
    column = await create_column(client, board["id"], owner["headers"], "Todo")
    create_response = await client.post(
        f"/api/v1/boards/{board['id']}/columns/{column['id']}/tasks",
        json={"title": "Document API", "description": "Keep this text"},
        headers=owner["headers"],
    )
    assert create_response.status_code == 201
    task = create_response.json()

    title_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={"title": "Document endpoints"},
        headers=owner["headers"],
    )
    assert title_response.status_code == 200
    assert title_response.json()["description"] == "Keep this text"

    text_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={"description": "Updated text"},
        headers=owner["headers"],
    )
    assert text_response.status_code == 200
    assert text_response.json()["description"] == "Updated text"

    empty_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={"description": ""},
        headers=owner["headers"],
    )
    assert empty_response.status_code == 200
    assert empty_response.json()["description"] is None

    restore_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={"description": "Clear with null next"},
        headers=owner["headers"],
    )
    assert restore_response.status_code == 200

    null_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={"description": None},
        headers=owner["headers"],
    )
    assert null_response.status_code == 200
    assert null_response.json()["description"] is None

    board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert board_response.status_code == 200
    assert board_response.json()["columns"][0]["tasks"][0]["description"] is None


@pytest.mark.asyncio
async def test_task_related_endpoints_errors_permissions_and_board_cascade(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("optional-owner@example.com")
    member = await create_user("optional-member@example.com")
    outsider = await create_user("optional-outsider@example.com")
    board = await create_board(client, owner["headers"], "Optional Flow")

    invite_response = await client.post(
        f"/api/v1/boards/{board['id']}/members",
        json={"email": member["email"]},
        headers=owner["headers"],
    )
    assert invite_response.status_code == 201

    column = await create_column(client, board["id"], owner["headers"], "Doing")
    task = await create_task(
        client, board["id"], column["id"], owner["headers"], "Notify assignee"
    )

    outsider_task_response = await client.post(
        f"/api/v1/boards/{board['id']}/columns/{column['id']}/tasks",
        json={"title": "Blocked"},
        headers=outsider["headers"],
    )
    assert outsider_task_response.status_code == 403

    missing_column_response = await client.post(
        f"/api/v1/boards/{board['id']}/columns/{uuid4()}/tasks",
        json={"title": "Missing column"},
        headers=owner["headers"],
    )
    assert missing_column_response.status_code == 404

    missing_task_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{uuid4()}",
        json={"title": "Missing task"},
        headers=owner["headers"],
    )
    assert missing_task_response.status_code == 404

    empty_task_patch_response = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}",
        json={},
        headers=owner["headers"],
    )
    assert empty_task_patch_response.status_code == 400

    tag_response = await client.post(
        f"/api/v1/boards/{board['id']}/tags",
        json={"name": "urgent", "color": "#FF5630"},
        headers=owner["headers"],
    )
    assert tag_response.status_code == 201
    tag = tag_response.json()

    list_tags_response = await client.get(
        f"/api/v1/boards/{board['id']}/tags",
        headers=owner["headers"],
    )
    assert list_tags_response.status_code == 200
    assert [listed_tag["id"] for listed_tag in list_tags_response.json()] == [tag["id"]]

    attach_tag_response = await client.post(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}/tags",
        json={"tag_id": tag["id"]},
        headers=owner["headers"],
    )
    assert attach_tag_response.status_code == 201

    remove_tag_response = await client.delete(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}/tags/{tag['id']}",
        headers=owner["headers"],
    )
    assert remove_tag_response.status_code == 204

    add_assignee_response = await client.post(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}/assignees",
        json={"user_id": member["id"]},
        headers=owner["headers"],
    )
    assert add_assignee_response.status_code == 201

    notifications_response = await client.get(
        "/api/v1/notifications",
        headers=member["headers"],
    )
    assert notifications_response.status_code == 200
    notification = notifications_response.json()[0]
    assert notification["related_task_id"] == task["id"]
    assert notification["is_read"] is False

    other_user_read_response = await client.patch(
        f"/api/v1/notifications/{notification['id']}/read",
        headers=owner["headers"],
    )
    assert other_user_read_response.status_code == 403

    read_response = await client.patch(
        f"/api/v1/notifications/{notification['id']}/read",
        headers=member["headers"],
    )
    assert read_response.status_code == 200
    assert read_response.json() == {"id": notification["id"], "is_read": True}

    read_all_response = await client.patch(
        "/api/v1/notifications/read-all",
        headers=member["headers"],
    )
    assert read_all_response.status_code == 200

    remove_assignee_response = await client.delete(
        f"/api/v1/boards/{board['id']}/tasks/{task['id']}/assignees/{member['id']}",
        headers=owner["headers"],
    )
    assert remove_assignee_response.status_code == 204

    delete_tag_response = await client.delete(
        f"/api/v1/boards/{board['id']}/tags/{tag['id']}",
        headers=owner["headers"],
    )
    assert delete_tag_response.status_code == 204

    delete_board_response = await client.delete(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert delete_board_response.status_code == 204

    board_after_delete_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert board_after_delete_response.status_code == 404

    notifications_after_delete_response = await client.get(
        "/api/v1/notifications",
        headers=member["headers"],
    )
    assert notifications_after_delete_response.status_code == 200
    assert notifications_after_delete_response.json() == []


@pytest.mark.asyncio
async def test_move_task_rejects_column_from_another_board_with_400(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("cross-board-move@example.com")
    source_board = await create_board(client, owner["headers"], "Source Board")
    target_board = await create_board(client, owner["headers"], "Target Board")
    source_column = await create_column(
        client, source_board["id"], owner["headers"], "Todo"
    )
    foreign_column = await create_column(
        client, target_board["id"], owner["headers"], "Foreign Done"
    )
    task = await create_task(
        client,
        source_board["id"],
        source_column["id"],
        owner["headers"],
        "Stay in source board",
    )

    response = await client.patch(
        f"/api/v1/boards/{source_board['id']}/tasks/{task['id']}",
        json={"column_id": foreign_column["id"], "position": 1},
        headers=owner["headers"],
    )

    assert response.status_code == 400
    assert response.json() == {"detail": "Column does not belong to this board"}


@pytest.mark.asyncio
async def test_delete_task_reorders_remaining_positions_sequentially(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("delete-position-owner@example.com")
    board = await create_board(client, owner["headers"], "Delete Positions")
    column = await create_column(client, board["id"], owner["headers"], "Queue")
    first = await create_task(
        client, board["id"], column["id"], owner["headers"], "First"
    )
    second = await create_task(
        client, board["id"], column["id"], owner["headers"], "Second"
    )
    third = await create_task(
        client, board["id"], column["id"], owner["headers"], "Third"
    )
    fourth = await create_task(
        client, board["id"], column["id"], owner["headers"], "Fourth"
    )

    delete_response = await client.delete(
        f"/api/v1/boards/{board['id']}/tasks/{second['id']}",
        headers=owner["headers"],
    )
    board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )

    assert delete_response.status_code == 204
    assert delete_response.content == b""
    assert board_response.status_code == 200
    tasks = board_response.json()["columns"][0]["tasks"]
    assert [(task["id"], task["position"]) for task in tasks] == [
        (first["id"], 1),
        (third["id"], 2),
        (fourth["id"], 3),
    ]


@pytest.mark.asyncio
async def test_drag_drop_moves_clamp_tail_and_reindex_positions(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("drag-drop-owner@example.com")
    board = await create_board(client, owner["headers"], "Drag Drop")
    backlog = await create_column(client, board["id"], owner["headers"], "Backlog")
    doing = await create_column(client, board["id"], owner["headers"], "Doing")
    empty = await create_column(client, board["id"], owner["headers"], "Done")
    first = await create_task(
        client, board["id"], backlog["id"], owner["headers"], "First"
    )
    second = await create_task(
        client, board["id"], backlog["id"], owner["headers"], "Second"
    )
    third = await create_task(
        client, board["id"], backlog["id"], owner["headers"], "Third"
    )
    doing_first = await create_task(
        client, board["id"], doing["id"], owner["headers"], "Existing destination"
    )

    move_to_top = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{third['id']}",
        json={"column_id": backlog["id"], "position": 1},
        headers=owner["headers"],
    )
    assert move_to_top.status_code == 200
    assert move_to_top.json()["position"] == 1

    move_to_tail = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{third['id']}",
        json={"column_id": backlog["id"], "position": 999},
        headers=owner["headers"],
    )
    assert move_to_tail.status_code == 200
    assert move_to_tail.json()["position"] == 3

    move_cross_column_to_tail = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{third['id']}",
        json={"column_id": doing["id"], "position": 999},
        headers=owner["headers"],
    )
    assert move_cross_column_to_tail.status_code == 200
    assert move_cross_column_to_tail.json()["position"] == 2

    move_to_empty_column = await client.patch(
        f"/api/v1/boards/{board['id']}/tasks/{second['id']}",
        json={"column_id": empty["id"], "position": 999},
        headers=owner["headers"],
    )
    assert move_to_empty_column.status_code == 200
    assert move_to_empty_column.json()["position"] == 1

    board_response = await client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert board_response.status_code == 200
    columns = {column["id"]: column["tasks"] for column in board_response.json()["columns"]}
    assert [(task["id"], task["position"]) for task in columns[backlog["id"]]] == [
        (first["id"], 1),
    ]
    assert [(task["id"], task["position"]) for task in columns[doing["id"]]] == [
        (doing_first["id"], 1),
        (third["id"], 2),
    ]
    assert [(task["id"], task["position"]) for task in columns[empty["id"]]] == [
        (second["id"], 1),
    ]


@pytest.mark.asyncio
async def test_concurrent_creates_allocate_sequential_positions(
    concurrent_client: httpx.AsyncClient,
):
    owner = await create_authenticated_user(
        concurrent_client, "concurrent-position-owner@example.com"
    )
    board = await create_board(
        concurrent_client, owner["headers"], "Concurrent Positions"
    )

    columns = await asyncio.gather(
        create_column(concurrent_client, board["id"], owner["headers"], "Todo"),
        create_column(concurrent_client, board["id"], owner["headers"], "Doing"),
    )
    assert sorted(column["position"] for column in columns) == [1, 2]

    tasks = await asyncio.gather(
        create_task(
            concurrent_client,
            board["id"],
            columns[0]["id"],
            owner["headers"],
            "Concurrent A",
        ),
        create_task(
            concurrent_client,
            board["id"],
            columns[0]["id"],
            owner["headers"],
            "Concurrent B",
        ),
    )
    assert sorted(task["position"] for task in tasks) == [1, 2]

    board_response = await concurrent_client.get(
        f"/api/v1/boards/{board['id']}",
        headers=owner["headers"],
    )
    assert board_response.status_code == 200
    listed_columns = {
        column["id"]: column
        for column in board_response.json()["columns"]
    }
    assert [
        task["position"] for task in listed_columns[columns[0]["id"]]["tasks"]
    ] == [1, 2]


@pytest.mark.asyncio
async def test_seed_tags_is_idempotent_for_board_members(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("seed-owner@example.com")
    member = await create_user("seed-member@example.com")
    outsider = await create_user("seed-outsider@example.com")
    board = await create_board(client, owner["headers"], "Seed Tags")

    invite_response = await client.post(
        f"/api/v1/boards/{board['id']}/members",
        json={"email": member["email"]},
        headers=owner["headers"],
    )
    assert invite_response.status_code == 201

    initial_tags = [
        {"name": "Feature", "color": "#b8bcff"},
        {"name": "Bug", "color": "#ffaaaa"},
    ]
    first_response = await client.post(
        f"/api/v1/boards/{board['id']}/tags/seed",
        json=initial_tags,
        headers=owner["headers"],
    )
    assert first_response.status_code == 200
    first_tags = {tag["name"]: tag for tag in first_response.json()}
    assert set(first_tags) == {"Feature", "Bug"}

    repeated_response = await client.post(
        f"/api/v1/boards/{board['id']}/tags/seed",
        json=[
            {"name": "Feature", "color": "#000000"},
            {"name": "Bug", "color": "#000000"},
        ],
        headers=member["headers"],
    )
    assert repeated_response.status_code == 200
    repeated_tags = {tag["name"]: tag for tag in repeated_response.json()}
    assert repeated_tags["Feature"]["id"] == first_tags["Feature"]["id"]
    assert repeated_tags["Feature"]["color"] == "#b8bcff"
    assert repeated_tags["Bug"]["id"] == first_tags["Bug"]["id"]
    assert repeated_tags["Bug"]["color"] == "#ffaaaa"

    outsider_response = await client.post(
        f"/api/v1/boards/{board['id']}/tags/seed",
        json=initial_tags,
        headers=outsider["headers"],
    )
    assert outsider_response.status_code == 403

    list_response = await client.get(
        f"/api/v1/boards/{board['id']}/tags",
        headers=owner["headers"],
    )
    assert list_response.status_code == 200
    assert len(list_response.json()) == 2


@pytest.mark.asyncio
async def test_add_tag_rejects_tag_from_another_board_with_400(
    client: httpx.AsyncClient,
    create_user,
):
    owner = await create_user("cross-board-tag@example.com")
    source_board = await create_board(client, owner["headers"], "Task Tags")
    foreign_board = await create_board(client, owner["headers"], "Foreign Tags")
    source_column = await create_column(
        client, source_board["id"], owner["headers"], "Doing"
    )
    task = await create_task(
        client,
        source_board["id"],
        source_column["id"],
        owner["headers"],
        "Keep source tags",
    )
    tag_response = await client.post(
        f"/api/v1/boards/{foreign_board['id']}/tags",
        json={"name": "foreign", "color": "#1D4ED8"},
        headers=owner["headers"],
    )
    assert tag_response.status_code == 201
    foreign_tag = tag_response.json()

    response = await client.post(
        f"/api/v1/boards/{source_board['id']}/tasks/{task['id']}/tags",
        json={"tag_id": foreign_tag["id"]},
        headers=owner["headers"],
    )

    assert response.status_code == 400
    assert response.json() == {"detail": "Tag does not belong to this board"}
