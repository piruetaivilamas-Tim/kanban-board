from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import require_board_member
from app.models.board_member import BoardMember
from app.schemas.column import ColumnCreate, ColumnResponse, ColumnUpdate
from app.services import column_service

router = APIRouter()


@router.post(
    "/{board_id}/columns",
    response_model=ColumnResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_column(
    board_id: UUID,
    data: ColumnCreate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await column_service.create_column(db, board_id, data)


@router.patch(
    "/{board_id}/columns/{column_id}",
    response_model=ColumnResponse,
)
async def update_column(
    board_id: UUID,
    column_id: UUID,
    data: ColumnUpdate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await column_service.update_column(db, board_id, column_id, data)


@router.delete(
    "/{board_id}/columns/{column_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_column(
    board_id: UUID,
    column_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    await column_service.delete_column(db, board_id, column_id)
