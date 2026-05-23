from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import require_board_member
from app.models.board_member import BoardMember
from app.schemas.task import (
    AssigneeCreate,
    TagAttach,
    TaskAssigneeResponse,
    TaskCreate,
    TaskPatchResponse,
    TaskResponse,
    TaskTagResponse,
    TaskUpdate,
)
from app.services import task_service

router = APIRouter()


@router.post(
    "/{board_id}/columns/{column_id}/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_task(
    board_id: UUID,
    column_id: UUID,
    data: TaskCreate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await task_service.create_task(db, board_id, column_id, data)


@router.patch(
    "/{board_id}/tasks/{task_id}",
    response_model=TaskPatchResponse,
)
async def update_task(
    board_id: UUID,
    task_id: UUID,
    data: TaskUpdate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await task_service.update_task(db, board_id, task_id, data)


@router.delete(
    "/{board_id}/tasks/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_task(
    board_id: UUID,
    task_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    await task_service.delete_task(db, board_id, task_id)


@router.post(
    "/{board_id}/tasks/{task_id}/assignees",
    response_model=TaskAssigneeResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_assignee(
    board_id: UUID,
    task_id: UUID,
    data: AssigneeCreate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await task_service.add_assignee(db, board_id, task_id, data)


@router.delete(
    "/{board_id}/tasks/{task_id}/assignees/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_assignee(
    board_id: UUID,
    task_id: UUID,
    user_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    await task_service.remove_assignee(db, board_id, task_id, user_id)


@router.post(
    "/{board_id}/tasks/{task_id}/tags",
    response_model=TaskTagResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_tag(
    board_id: UUID,
    task_id: UUID,
    data: TagAttach,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await task_service.add_tag(db, board_id, task_id, data)


@router.delete(
    "/{board_id}/tasks/{task_id}/tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_tag(
    board_id: UUID,
    task_id: UUID,
    tag_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    await task_service.remove_tag(db, board_id, task_id, tag_id)
