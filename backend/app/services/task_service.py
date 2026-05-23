from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.board_member import BoardMember
from app.models.column import Column
from app.models.tag import Tag
from app.models.task import Task
from app.models.task_assignee import TaskAssignee
from app.models.task_tag import TaskTag
from app.models.user import User
from app.schemas.task import (
    AssigneeCreate,
    TagAttach,
    TaskAssigneeResponse,
    TaskCreate,
    TaskTagResponse,
    TaskUpdate,
)
from app.services import notification_service

MAX_POSITION_RETRIES = 3


async def _get_column_for_board(
    db: AsyncSession,
    board_id: UUID,
    column_id: UUID,
    *,
    for_update: bool = False,
) -> Column:
    statement = select(Column).where(Column.id == column_id)
    if for_update:
        statement = statement.with_for_update()
    result = await db.execute(statement)
    column = result.scalar_one_or_none()
    if not column:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Column not found",
        )

    if column.board_id != board_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Column does not belong to this board",
        )

    return column


async def _lock_columns_for_positions(
    db: AsyncSession, board_id: UUID, column_ids: set[UUID]
) -> None:
    ordered_ids = sorted(column_ids, key=str)
    result = await db.execute(
        select(Column)
        .where(Column.id.in_(ordered_ids), Column.board_id == board_id)
        .order_by(Column.id.asc())
        .with_for_update()
    )
    if len(result.scalars().all()) != len(ordered_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Column does not belong to this board",
        )


async def _get_task_for_board(
    db: AsyncSession, board_id: UUID, task_id: UUID
) -> Task:
    result = await db.execute(
        select(Task)
        .join(Column, Task.column_id == Column.id)
        .where(Task.id == task_id, Column.board_id == board_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found",
        )
    return task


async def _next_position_after_column_lock(db: AsyncSession, column_id: UUID) -> int:
    result = await db.execute(
        select(func.coalesce(func.max(Task.position), 0)).where(
            Task.column_id == column_id
        )
    )
    return result.scalar_one() + 1


async def reorder_after_delete(
    db: AsyncSession, column_id: UUID, deleted_position: int
) -> None:
    await db.execute(
        update(Task)
        .where(
            Task.column_id == column_id,
            Task.position > deleted_position,
        )
        .values(position=Task.position - 1)
    )


async def _ordered_tasks(db: AsyncSession, column_id: UUID) -> list[Task]:
    result = await db.execute(
        select(Task)
        .where(Task.column_id == column_id)
        .order_by(Task.position.asc(), Task.created_at.asc(), Task.id.asc())
    )
    return list(result.scalars().all())


def _reindex_tasks(tasks: list[Task]) -> None:
    for position, queued_task in enumerate(tasks, start=1):
        queued_task.position = position


async def move_task(
    db: AsyncSession,
    task: Task,
    new_column_id: UUID,
    new_position: int,
) -> None:
    old_column_id = task.column_id
    source_tasks = await _ordered_tasks(db, old_column_id)
    remaining_source_tasks = [
        queued_task for queued_task in source_tasks if queued_task.id != task.id
    ]

    if old_column_id == new_column_id:
        destination_tasks = remaining_source_tasks
    else:
        destination_tasks = await _ordered_tasks(db, new_column_id)

    clamped_position = min(max(new_position, 1), len(destination_tasks) + 1)
    destination_tasks.insert(clamped_position - 1, task)

    task.column_id = new_column_id
    if old_column_id != new_column_id:
        _reindex_tasks(remaining_source_tasks)
    _reindex_tasks(destination_tasks)


async def create_task(
    db: AsyncSession,
    board_id: UUID,
    column_id: UUID,
    data: TaskCreate,
) -> Task:
    for attempt in range(MAX_POSITION_RETRIES):
        try:
            await _get_column_for_board(
                db, board_id, column_id, for_update=True
            )
            position = await _next_position_after_column_lock(db, column_id)
            task = Task(
                column_id=column_id,
                title=data.title,
                description=data.description,
                position=position,
            )
            db.add(task)
            await db.commit()
            await db.refresh(task)
            return task
        except IntegrityError:
            await db.rollback()
            if attempt == MAX_POSITION_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Unable to allocate a unique task position",
                )

    raise RuntimeError("Task position retry loop exited unexpectedly")


async def update_task(
    db: AsyncSession,
    board_id: UUID,
    task_id: UUID,
    data: TaskUpdate,
) -> Task:
    update_data = data.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one field must be provided",
        )

    if "description" in data.model_fields_set and update_data["description"] == "":
        update_data["description"] = None

    task = await _get_task_for_board(db, board_id, task_id)

    requested_column_id = update_data.pop("column_id", None)
    requested_position = update_data.pop("position", None)
    if update_data.get("title") is None:
        update_data.pop("title", None)
    for field, value in update_data.items():
        setattr(task, field, value)

    if requested_column_id is not None or requested_position is not None:
        new_column_id = requested_column_id or task.column_id

        if new_column_id != task.column_id:
            await _get_column_for_board(db, board_id, new_column_id)
        await _lock_columns_for_positions(
            db, board_id, {task.column_id, new_column_id}
        )

        if new_column_id != task.column_id:
            if requested_position is None:
                new_position = await _next_position_after_column_lock(
                    db, new_column_id
                )
            else:
                new_position = requested_position
        else:
            if requested_position is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="position is required when moving within the same column",
                )
            new_position = requested_position

        await move_task(db, task, new_column_id, new_position)

    await db.commit()
    await db.refresh(task)
    return task


async def delete_task(
    db: AsyncSession, board_id: UUID, task_id: UUID
) -> None:
    task = await _get_task_for_board(db, board_id, task_id)
    await _lock_columns_for_positions(db, board_id, {task.column_id})
    column_id = task.column_id
    deleted_position = task.position

    await db.delete(task)
    await reorder_after_delete(db, column_id, deleted_position)
    await db.commit()


async def add_assignee(
    db: AsyncSession,
    board_id: UUID,
    task_id: UUID,
    data: AssigneeCreate,
) -> TaskAssigneeResponse:
    task = await _get_task_for_board(db, board_id, task_id)

    user = await db.get(User, data.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    membership = await db.get(BoardMember, (board_id, data.user_id))
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User is not a member of this board",
        )

    existing = await db.get(TaskAssignee, (task_id, data.user_id))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is already assigned to this task",
        )

    assignee = TaskAssignee(task_id=task_id, user_id=data.user_id)
    db.add(assignee)
    notification_service.create_assignment_notification(db, data.user_id, task)
    await db.commit()
    return TaskAssigneeResponse(task_id=task_id, user_id=data.user_id)


async def remove_assignee(
    db: AsyncSession,
    board_id: UUID,
    task_id: UUID,
    user_id: UUID,
) -> None:
    await _get_task_for_board(db, board_id, task_id)

    assignee = await db.get(TaskAssignee, (task_id, user_id))
    if not assignee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignee not found",
        )

    await db.delete(assignee)
    await db.commit()


async def add_tag(
    db: AsyncSession,
    board_id: UUID,
    task_id: UUID,
    data: TagAttach,
) -> TaskTagResponse:
    await _get_task_for_board(db, board_id, task_id)

    tag = await db.get(Tag, data.tag_id)
    if not tag:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tag not found",
        )

    if tag.board_id != board_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tag does not belong to this board",
        )

    existing = await db.get(TaskTag, (task_id, data.tag_id))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tag is already attached to this task",
        )

    task_tag = TaskTag(task_id=task_id, tag_id=data.tag_id)
    db.add(task_tag)
    await db.commit()
    return TaskTagResponse(task_id=task_id, tag_id=data.tag_id)


async def remove_tag(
    db: AsyncSession,
    board_id: UUID,
    task_id: UUID,
    tag_id: UUID,
) -> None:
    await _get_task_for_board(db, board_id, task_id)

    task_tag = await db.get(TaskTag, (task_id, tag_id))
    if not task_tag:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tag not attached to this task",
        )

    await db.delete(task_tag)
    await db.commit()
