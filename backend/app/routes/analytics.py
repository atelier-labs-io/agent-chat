"""
Rotas de analytics admin — agregações sobre `message_feedback` e tabelas auxiliares.
Todas as rotas exigem `is_admin`.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from config.database import get_db
from models.user import User
from routes.auth import get_current_admin_user
from schemas.analytics import AnalyticsDashboardResponse, FeedbackQueueResponse
from services.analytics import AnalyticsService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard", response_model=AnalyticsDashboardResponse)
async def get_dashboard(
    window: str = Query("30d", description="7d | 30d | 90d | all"),
    agent_id: Optional[int] = Query(None),
    company: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin_user),
):
    """Devolve KPIs, ranking de agentes, série temporal, top utilizadores,
    top empresas e contadores de governança para o período pedido."""
    return AnalyticsService.dashboard(
        db, window=window, agent_id=agent_id, company=company
    )


@router.get("/feedback-queue", response_model=FeedbackQueueResponse)
async def get_feedback_queue(
    action: str = Query(
        "thumbs_down", description="thumbs_down | thumbs_up | regenerate | all"
    ),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    agent_id: Optional[int] = Query(None),
    company: Optional[str] = Query(None),
    has_metadata: bool = Query(
        False, description="Se true, devolve apenas itens com tags/comentário"
    ),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin_user),
):
    """Lista paginada de feedback (default: thumbs_down) com prompt + resposta
    para revisão de qualidade pelos administradores."""
    return AnalyticsService.feedback_queue(
        db,
        action=action,
        limit=limit,
        offset=offset,
        agent_id=agent_id,
        company=company,
        has_metadata=has_metadata,
    )
