from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    position: Optional[int] = Field(None, ge=1)
    column_id: Optional[UUID] = None


class TaskResponse(BaseModel):
    id: UUID
    column_id: UUID
    title: str
    description: Optional[str]
    position: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskPatchResponse(BaseModel):
    id: UUID
    column_id: UUID
    title: str
    description: Optional[str]
    position: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AssigneeCreate(BaseModel):
    user_id: UUID


class TaskAssigneeResponse(BaseModel):
    task_id: UUID
    user_id: UUID


class TagAttach(BaseModel):
    tag_id: UUID


class TaskTagResponse(BaseModel):
    task_id: UUID
    tag_id: UUID
