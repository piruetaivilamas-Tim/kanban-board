from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import require_board_member
from app.models.board_member import BoardMember
from app.models.tag import Tag
from app.schemas.tag import TagCreate, TagResponse

router = APIRouter()


@router.get("/{board_id}/tags", response_model=list[TagResponse])
async def list_tags(
    board_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Tag)
        .where(Tag.board_id == board_id)
        .order_by(Tag.name.asc())
    )
    return list(result.scalars().all())


@router.post(
    "/{board_id}/tags",
    response_model=TagResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_tag(
    board_id: UUID,
    data: TagCreate,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    tag = Tag(board_id=board_id, name=data.name, color=data.color)
    db.add(tag)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tag name already exists in this board",
        )

    await db.refresh(tag)
    return tag


@router.post(
    "/{board_id}/tags/seed",
    response_model=list[TagResponse],
    status_code=status.HTTP_200_OK,
)
async def seed_tags(
    board_id: UUID,
    data: list[TagCreate],
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    requested_tags = {tag.name: tag for tag in data}
    if requested_tags:
        statement = (
            insert(Tag)
            .values(
                [
                    {
                        "board_id": board_id,
                        "name": tag.name,
                        "color": tag.color,
                    }
                    for tag in requested_tags.values()
                ]
            )
            .on_conflict_do_nothing(constraint="uq_tags_board_name")
        )
        await db.execute(statement)
        await db.commit()

    result = await db.execute(
        select(Tag)
        .where(
            Tag.board_id == board_id,
            Tag.name.in_(list(requested_tags)),
        )
        .order_by(Tag.name.asc())
    )
    return list(result.scalars().all())


@router.delete(
    "/{board_id}/tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_tag(
    board_id: UUID,
    tag_id: UUID,
    _member: BoardMember = Depends(require_board_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Tag).where(Tag.id == tag_id, Tag.board_id == board_id)
    )
    tag = result.scalar_one_or_none()
    if not tag:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tag not found",
        )

    await db.delete(tag)
    await db.commit()
