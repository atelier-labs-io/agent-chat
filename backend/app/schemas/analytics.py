from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel


class AnalyticsKpi(BaseModel):
    total_feedback: int
    thumbs_up: int
    thumbs_down: int
    regenerate: int
    score_liquido: float
    active_users: int
    total_feedback_prev: int
    active_users_prev: int


class AgentRankingItem(BaseModel):
    agent_id: int
    agent_name: str
    total: int
    thumbs_up: int
    thumbs_down: int
    regenerate: int
    score_liquido: float


class TimeseriesPoint(BaseModel):
    bucket: str  # ISO date (yyyy-mm-dd)
    thumbs_up: int
    thumbs_down: int
    regenerate: int


class TopUserItem(BaseModel):
    user_id: int
    email: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    company_name: Optional[str] = None
    total: int
    thumbs_up: int
    thumbs_down: int
    regenerate: int


class TopCompanyItem(BaseModel):
    company_name: str
    users: int
    total: int


class NegativeTagItem(BaseModel):
    tag: str
    count: int


class NegativeFeedbackSummary(BaseModel):
    with_metadata: int
    with_comment: int
    top_tags: list[NegativeTagItem]


class GovernanceCounters(BaseModel):
    users_total: int
    users_active: int
    users_admin: int
    users_without_agent: int
    users_must_change_password: int
    agents_total: int
    agents_without_users: int
    groups_total: int
    pending_setup_tokens: int


class AnalyticsDashboardResponse(BaseModel):
    window: str
    window_start: datetime
    window_end: datetime
    kpis: AnalyticsKpi
    agents: list[AgentRankingItem]
    timeseries: list[TimeseriesPoint]
    top_users: list[TopUserItem]
    top_companies: list[TopCompanyItem]
    governance: GovernanceCounters
    negative_summary: NegativeFeedbackSummary


class FeedbackQueueItem(BaseModel):
    id: int
    user_id: int
    user_email: str
    user_first_name: Optional[str] = None
    user_last_name: Optional[str] = None
    company_name: Optional[str] = None
    agent_id: int
    agent_name: str
    action: str
    user_prompt: Optional[str] = None
    agent_response: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None
    external_session_id: str
    created_at: datetime


class FeedbackQueueResponse(BaseModel):
    items: list[FeedbackQueueItem]
    total: int
    limit: int
    offset: int
