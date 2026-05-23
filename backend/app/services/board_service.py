from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from app.models.board import Board
from app.models.board_member import BoardMember
from app.models.column import Column
from app.models.task import Task
from app.models.task_assignee import TaskAssignee
from app.models.user import User
from app.schemas.board import (
    BoardCreate,
    BoardDetailResponse,
    BoardListResponse,
    BoardMemberResponse,
    BoardUpdate,
    ColumnNested,
    MemberInviteRequest,
    TaskNested,
    BoardMemberUserResponse,
)
from app.schemas.tag import TagResponse


async def list_boards(db: AsyncSession, user_id: UUID) -> list[BoardListResponse]:
    viewer_membership = aliased(BoardMember)
    counted_membership = aliased(BoardMember)
    result = await db.execute(
        select(
            Board,
            func.count(distinct(Column.id)).label("columns_count"),
            func.count(distinct(Task.id)).label("tasks_count"),
            func.count(distinct(counted_membership.user_id)).label("members_count"),
        )
        .join(
            viewer_membership,
            viewer_membership.board_id == Board.id,
        )
        .outerjoin(Column, Column.board_id == Board.id)
        .outerjoin(Task, Task.column_id == Column.id)
        .outerjoin(counted_membership, counted_membership.board_id == Board.id)
        .where(viewer_membership.user_id == user_id)
        .group_by(Board.id)
        .order_by(Board.updated_at.desc())
    )
    return [
        BoardListResponse(
            id=board.id,
            name=board.name,
            owner_id=board.owner_id,
            created_at=board.created_at,
            updated_at=board.updated_at,
            columns_count=columns_count,
            tasks_count=tasks_count,
            members_count=members_count,
        )
        for board, columns_count, tasks_count, members_count in result.all()
    ]


async def create_board(db: AsyncSession, user_id: UUID, data: BoardCreate) -> Board:
    board = Board(name=data.name, owner_id=user_id)
    db.add(board)
    await db.flush()

    membership = BoardMember(
        board_id=board.id,
        user_id=user_id,
        role="owner",
    )
    db.add(membership)
    await db.commit()
    await db.refresh(board)
    return board


async def get_board_detail(db: AsyncSession, board_id: UUID) -> BoardDetailResponse:
    result = await db.execute(
        select(Board)
        .where(Board.id == board_id)
        .options(
            selectinload(Board.columns).selectinload(Column.tasks).selectinload(Task.assignees),
            selectinload(Board.columns).selectinload(Column.tasks).selectinload(Task.tags),
            selectinload(Board.members).selectinload(BoardMember.user),
            selectinload(Board.tags)
        )
    )
    board = result.scalar_one_or_none()
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board not found",
        )

    columns = sorted(board.columns, key=lambda c: c.position)
    column_responses = []
    for column in columns:
        tasks = sorted(column.tasks, key=lambda t: t.position)
        column_responses.append(
            ColumnNested(
                id=column.id,
                board_id=column.board_id,
                name=column.name,
                position=column.position,
                updated_at=column.updated_at,
                tasks=[TaskNested.model_validate(t) for t in tasks],
            )
        )

    member_responses = [
        BoardMemberUserResponse(
            id=m.user.id,
            name=m.user.name,
            email=m.user.email,
            role=m.role,
            invited_at=m.invited_at
        ) for m in board.members if m.user
    ]

    tag_responses = [
        TagResponse(
            id=t.id,
            board_id=t.board_id,
            name=t.name,
            color=t.color
        ) for t in board.tags
    ]

    return BoardDetailResponse(
        id=board.id,
        name=board.name,
        owner_id=board.owner_id,
        created_at=board.created_at,
        updated_at=board.updated_at,
        columns=column_responses,
        members=member_responses,
        tags=tag_responses,
    )



async def update_board(
    db: AsyncSession, board_id: UUID, data: BoardUpdate
) -> Board:
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board not found",
        )

    board.name = data.name
    await db.commit()
    await db.refresh(board)
    return board


async def delete_board(db: AsyncSession, board_id: UUID) -> None:
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board not found",
        )

    await db.delete(board)
    await db.commit()


async def invite_member(
    db: AsyncSession, board_id: UUID, data: MemberInviteRequest
) -> BoardMemberResponse:
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    existing = await db.get(BoardMember, (board_id, user.id))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is already a member of this board",
        )

    membership = BoardMember(
        board_id=board_id,
        user_id=user.id,
        role="member",
    )
    db.add(membership)
    await db.commit()
    await db.refresh(membership)
    return BoardMemberResponse.from_member(membership)


async def remove_member(
    db: AsyncSession,
    board_id: UUID,
    target_user_id: UUID,
    current_user_id: UUID,
    actor_member: BoardMember,
) -> None:
    target = await db.get(BoardMember, (board_id, target_user_id))
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )

    if target.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Owner cannot leave the board; delete the board instead",
        )

    if actor_member.role == "owner":
        pass
    elif actor_member.role == "member":
        if target_user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Members can only remove themselves",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )

    board_task_ids = (
        select(Task.id)
        .join(Column, Task.column_id == Column.id)
        .where(Column.board_id == board_id)
    )
    await db.execute(
        delete(TaskAssignee).where(
            TaskAssignee.user_id == target_user_id,
            TaskAssignee.task_id.in_(board_task_ids),
        )
    )
    await db.delete(target)
    await db.commit()
