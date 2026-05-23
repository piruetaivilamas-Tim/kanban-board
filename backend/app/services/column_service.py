from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.board import Board
from app.models.column import Column
from app.schemas.column import ColumnCreate, ColumnUpdate

MAX_POSITION_RETRIES = 3


async def _get_column_for_board(
    db: AsyncSession, board_id: UUID, column_id: UUID
) -> Column:
    result = await db.execute(
        select(Column).where(
            Column.id == column_id,
            Column.board_id == board_id,
        )
    )
    column = result.scalar_one_or_none()
    if not column:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Column not found",
        )
    return column


async def _lock_board_for_positions(db: AsyncSession, board_id: UUID) -> None:
    result = await db.execute(
        select(Board).where(Board.id == board_id).with_for_update()
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board not found",
        )


async def _next_position_after_board_lock(db: AsyncSession, board_id: UUID) -> int:
    result = await db.execute(
        select(func.coalesce(func.max(Column.position), 0)).where(
            Column.board_id == board_id
        )
    )
    max_position = result.scalar_one()
    return max_position + 1


async def reorder_after_delete(
    db: AsyncSession, board_id: UUID, deleted_position: int
) -> None:
    await db.execute(
        update(Column)
        .where(
            Column.board_id == board_id,
            Column.position > deleted_position,
        )
        .values(position=Column.position - 1)
    )


async def move_column(
    db: AsyncSession, column: Column, new_position: int
) -> None:
    old_position = column.position
    board_id = column.board_id

    if old_position == new_position:
        return

    count_result = await db.execute(
        select(func.count())
        .select_from(Column)
        .where(Column.board_id == board_id)
    )
    column_count = count_result.scalar_one()
    if new_position < 1 or new_position > column_count:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid position",
        )

    if old_position < new_position:
        await db.execute(
            update(Column)
            .where(
                Column.board_id == board_id,
                Column.position > old_position,
                Column.position <= new_position,
            )
            .values(position=Column.position - 1)
        )
    else:
        await db.execute(
            update(Column)
            .where(
                Column.board_id == board_id,
                Column.position >= new_position,
                Column.position < old_position,
            )
            .values(position=Column.position + 1)
        )

    column.position = new_position


async def create_column(
    db: AsyncSession, board_id: UUID, data: ColumnCreate
) -> Column:
    for attempt in range(MAX_POSITION_RETRIES):
        try:
            await _lock_board_for_positions(db, board_id)
            position = await _next_position_after_board_lock(db, board_id)
            column = Column(board_id=board_id, name=data.name, position=position)
            db.add(column)
            await db.commit()
            await db.refresh(column)
            return column
        except IntegrityError:
            await db.rollback()
            if attempt == MAX_POSITION_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Unable to allocate a unique column position",
                )

    raise RuntimeError("Column position retry loop exited unexpectedly")


async def update_column(
    db: AsyncSession, board_id: UUID, column_id: UUID, data: ColumnUpdate
) -> Column:
    if data.name is None and data.position is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one field must be provided",
        )

    if data.position is not None:
        await _lock_board_for_positions(db, board_id)

    column = await _get_column_for_board(db, board_id, column_id)

    if data.name is not None:
        column.name = data.name
    if data.position is not None:
        await move_column(db, column, data.position)

    await db.commit()
    await db.refresh(column)
    return column


async def delete_column(
    db: AsyncSession, board_id: UUID, column_id: UUID
) -> None:
    await _lock_board_for_positions(db, board_id)
    column = await _get_column_for_board(db, board_id, column_id)
    deleted_position = column.position

    await db.delete(column)
    await reorder_after_delete(db, board_id, deleted_position)
    await db.commit()
