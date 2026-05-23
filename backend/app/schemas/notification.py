from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class NotificationResponse(BaseModel):
    id: UUID
    message: str
    is_read: bool
    related_task_id: UUID | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
