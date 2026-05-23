from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ColumnCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)


class ColumnUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    position: Optional[int] = Field(None, ge=1)


class ColumnResponse(BaseModel):
    id: UUID
    board_id: UUID
    name: str
    position: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
