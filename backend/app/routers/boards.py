from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import (
    get_current_user,
    require_board_member,
    require_board_owner,
)
from app.models.board_member import BoardMember
from app.models.user import User
from app.schemas.board import (
    BoardCreate,
    BoardDetailResponse,
    BoardListResponse,
    BoardMemberResponse,
    BoardResponse,
    BoardUpdate,
    MemberInviteRequest,
)
from app.services import board_service

router = APIRouter()


@router.get("", response_model=list[BoardListResponse])
async def list_boards(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    boards = await board_service.list_boards(db, current_user.id)
    return boards


@router.post("", response_model=BoardResponse, status_code=status.HTTP_201_CREATED)
async def create_board(
    data: BoardCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    board = await board_service.create_board(db, current_user.id, data)
    return board


@router.get("/{board_id}", response_model=BoardDetailResponse)
async def get_board(
    board_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    return await board_service.get_board_detail(db, board_id)


@router.patch("/{board_id}", response_model=BoardResponse)
async def update_board(
    board_id: UUID,
    data: BoardUpdate,
    _owner: BoardMember = Depends(require_board_owner),
    db: AsyncSession = Depends(get_db),
):
    return await board_service.update_board(db, board_id, data)


@router.delete("/{board_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_board(
    board_id: UUID,
    _owner: BoardMember = Depends(require_board_owner),
    db: AsyncSession = Depends(get_db),
):
    await board_service.delete_board(db, board_id)


@router.post(
    "/{board_id}/members",
    response_model=BoardMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
async def invite_member(
    board_id: UUID,
    data: MemberInviteRequest,
    _owner: BoardMember = Depends(require_board_owner),
    db: AsyncSession = Depends(get_db),
):
    return await board_service.invite_member(db, board_id, data)


@router.delete(
    "/{board_id}/members/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_member(
    board_id: UUID,
    user_id: UUID,
    member: BoardMember = Depends(require_board_member),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await board_service.remove_member(
        db, board_id, user_id, current_user.id, member
    )
