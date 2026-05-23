from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class BoardCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)


class BoardUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)


class BoardResponse(BaseModel):
    id: UUID
    name: str
    owner_id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BoardListResponse(BoardResponse):
    columns_count: int = 0
    tasks_count: int = 0
    members_count: int = 0


from app.schemas.user import UserResponse
from app.schemas.tag import TagResponse


class TaskNested(BaseModel):
    id: UUID
    column_id: UUID
    title: str
    description: Optional[str]
    position: int
    created_at: datetime
    updated_at: datetime
    tags: list[TagResponse] = []
    assignees: list[UserResponse] = []

    model_config = ConfigDict(from_attributes=True)


class ColumnNested(BaseModel):
    id: UUID
    board_id: UUID
    name: str
    position: int
    updated_at: datetime
    tasks: list[TaskNested] = []

    model_config = ConfigDict(from_attributes=True)


class BoardMemberUserResponse(BaseModel):
    id: UUID
    name: str
    email: str
    role: str
    invited_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BoardDetailResponse(BoardResponse):
    columns: list[ColumnNested] = []
    members: list[BoardMemberUserResponse] = []
    tags: list[TagResponse] = []


class MemberInviteRequest(BaseModel):
    email: EmailStr


class BoardMemberResponse(BaseModel):
    id: UUID
    board_id: UUID
    user_id: UUID
    role: str
    invited_at: datetime

    @classmethod
    def from_member(cls, member) -> "BoardMemberResponse":
        return cls(
            id=member.user_id,
            board_id=member.board_id,
            user_id=member.user_id,
            role=member.role,
            invited_at=member.invited_at,
        )
