from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

FeedbackAction = Literal["thumbs_up", "thumbs_down", "regenerate"]

AGENT_RESPONSE_MAX = 4000


class MessageFeedbackCreate(BaseModel):
    agent_id: int
    external_session_id: str = Field(min_length=1, max_length=255)
    message_ref: str = Field(min_length=1, max_length=255)
    action: FeedbackAction
    user_prompt: Optional[str] = None
    agent_response: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None


class MessageFeedbackUpdate(BaseModel):
    metadata: Optional[dict[str, Any]] = None


class MessageFeedbackResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    agent_id: int
    external_session_id: str
    message_ref: str
    action: str
    metadata: Optional[dict[str, Any]] = Field(
        default=None, validation_alias="extra_metadata"
    )
    created_at: datetime
