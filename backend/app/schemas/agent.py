from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator


class AgentCreate(BaseModel):
    name: str
    api_url: str
    api_token: str
    app_name: Optional[str] = None
    description: Optional[str] = None
    default_timeout: Optional[int] = 120
    max_retries: Optional[int] = 3


class AgentUpdate(BaseModel):
    name: Optional[str] = None
    api_url: Optional[str] = None
    api_token: Optional[str] = None
    app_name: Optional[str] = None
    description: Optional[str] = None
    default_timeout: Optional[int] = None
    max_retries: Optional[int] = None
    is_active: Optional[bool] = None


class AgentResponse(BaseModel):
    id: int
    name: str
    app_name: Optional[str] = None
    description: Optional[str] = None
    default_timeout: int
    max_retries: int
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode = True
        from_attributes = True


class AgentListResponse(BaseModel):
    id: int
    name: str
    app_name: str
    is_active: bool

    class Config:
        orm_mode = True
        from_attributes = True


class UserAgentAssign(BaseModel):
    agent_id: int
    is_default: Optional[bool] = False


class SuggestionSummary(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class AgentSummary(BaseModel):
    id: int
    name: str
    app_name: Optional[str] = None
    suggestions: list[SuggestionSummary] = []

    class Config:
        from_attributes = True


class UserAgentResponse(BaseModel):
    id: int
    user_id: int
    agent_id: int
    agent: AgentSummary
    is_default: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AgentSuggestionCreate(BaseModel):
    name: str
    agent_id: int
    description: Optional[str] = None


class AgentSuggestionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class AgentSuggestionAssign(BaseModel):
    suggestion_id: int


class AgentSuggestionResponse(BaseModel):
    id: int
    name: str
    agent_id: int
    description: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class AgentFromGroupResponse(BaseModel):
    """Agente herdado de um grupo"""

    agent_id: int
    agent: AgentSummary
    source: str = "group"

    class Config:
        from_attributes = True


class UserAgentsFullResponse(BaseModel):
    """Resposta completa com agentes individuais e de grupos"""

    individual: list[UserAgentResponse] = []
    from_groups: list[AgentFromGroupResponse] = []

    class Config:
        from_attributes = True
