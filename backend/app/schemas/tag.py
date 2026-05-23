from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TagCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    color: str = Field(..., min_length=1, max_length=20)


class TagResponse(BaseModel):
    id: UUID
    board_id: UUID
    name: str
    color: str

    model_config = ConfigDict(from_attributes=True)
