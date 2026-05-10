from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class GroupCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_active: Optional[bool] = True
    agent_ids: Optional[list[int]] = []


class GroupUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    agent_ids: Optional[list[int]] = []


class GroupResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    agent_ids: list[int] = []

    class Config:
        from_attributes = True


class GroupListResponse(BaseModel):
    groups: list[GroupResponse]
    total: int


class UserGroupAssign(BaseModel):
    group_ids: list[int]


class UserGroupResponse(BaseModel):
    user_id: int
    group_ids: list[int]
