from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import case, func, literal_column, text
from sqlalchemy.orm import Session

from models.agents import Agent, UserAgent
from models.groups import AgentGroup, Group, UserGroup
from models.message_feedback import MessageFeedback
from models.password_setup_token import PasswordSetupToken
from models.user import User
from schemas.analytics import (
    AgentRankingItem,
    AnalyticsDashboardResponse,
    AnalyticsKpi,
    FeedbackQueueItem,
    FeedbackQueueResponse,
    GovernanceCounters,
    NegativeFeedbackSummary,
    NegativeTagItem,
    TimeseriesPoint,
    TopCompanyItem,
    TopUserItem,
)

WINDOW_DAYS = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "all": None,
}


def _resolve_window(window: str) -> tuple[datetime, datetime, Optional[int]]:
    days = WINDOW_DAYS.get(window)
    end = datetime.now(timezone.utc)
    if days is None:
        # "all" — usa um valor antigo para o "início", mas mantém datas válidas.
        start = datetime(2000, 1, 1, tzinfo=timezone.utc)
    else:
        start = end - timedelta(days=days)
    return start, end, days


def _score_liquido(up: int, down: int) -> float:
    total = up + down
    if total == 0:
        return 0.0
    return round(((up - down) / total) * 100, 2)


def _action_counts(rows) -> dict[str, int]:
    counts = {"thumbs_up": 0, "thumbs_down": 0, "regenerate": 0}
    for action, total in rows:
        if action in counts:
            counts[action] = int(total)
    return counts


class AnalyticsService:
    @staticmethod
    def _base_feedback_query(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        company: Optional[str],
    ):
        q = db.query(MessageFeedback).filter(
            MessageFeedback.created_at >= start,
            MessageFeedback.created_at <= end,
        )
        if agent_id is not None:
            q = q.filter(MessageFeedback.agent_id == agent_id)
        if company:
            q = q.join(User, User.id == MessageFeedback.user_id).filter(
                User.company_name == company
            )
        return q

    @staticmethod
    def _kpis(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        company: Optional[str],
        days: Optional[int],
    ) -> AnalyticsKpi:
        rows = (
            AnalyticsService._base_feedback_query(db, start, end, agent_id, company)
            .with_entities(MessageFeedback.action, func.count(MessageFeedback.id))
            .group_by(MessageFeedback.action)
            .all()
        )
        counts = _action_counts(rows)
        total = sum(counts.values())

        active_users = (
            AnalyticsService._base_feedback_query(db, start, end, agent_id, company)
            .with_entities(func.count(func.distinct(MessageFeedback.user_id)))
            .scalar()
            or 0
        )

        # Período anterior — só faz sentido com janela definida
        if days is not None:
            prev_end = start
            prev_start = start - timedelta(days=days)
            prev_total = (
                AnalyticsService._base_feedback_query(
                    db, prev_start, prev_end, agent_id, company
                )
                .with_entities(func.count(MessageFeedback.id))
                .scalar()
                or 0
            )
            prev_active = (
                AnalyticsService._base_feedback_query(
                    db, prev_start, prev_end, agent_id, company
                )
                .with_entities(func.count(func.distinct(MessageFeedback.user_id)))
                .scalar()
                or 0
            )
        else:
            prev_total = 0
            prev_active = 0

        return AnalyticsKpi(
            total_feedback=total,
            thumbs_up=counts["thumbs_up"],
            thumbs_down=counts["thumbs_down"],
            regenerate=counts["regenerate"],
            score_liquido=_score_liquido(counts["thumbs_up"], counts["thumbs_down"]),
            active_users=int(active_users),
            total_feedback_prev=int(prev_total),
            active_users_prev=int(prev_active),
        )

    @staticmethod
    def _agent_ranking(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        company: Optional[str],
        limit: int = 10,
    ) -> list[AgentRankingItem]:
        up = func.sum(
            case((MessageFeedback.action == "thumbs_up", 1), else_=0)
        ).label("up")
        down = func.sum(
            case((MessageFeedback.action == "thumbs_down", 1), else_=0)
        ).label("down")
        regen = func.sum(
            case((MessageFeedback.action == "regenerate", 1), else_=0)
        ).label("regen")

        q = AnalyticsService._base_feedback_query(
            db, start, end, agent_id, company
        ).with_entities(
            MessageFeedback.agent_id,
            Agent.name,
            func.count(MessageFeedback.id).label("total"),
            up,
            down,
            regen,
        )
        # join Agent (cuidado: _base_feedback_query já pode ter joined User)
        q = q.join(Agent, Agent.id == MessageFeedback.agent_id)
        q = q.group_by(MessageFeedback.agent_id, Agent.name)
        q = q.order_by(func.count(MessageFeedback.id).desc()).limit(limit)

        items = []
        for aid, name, total, u, d, r in q.all():
            items.append(
                AgentRankingItem(
                    agent_id=aid,
                    agent_name=name,
                    total=int(total or 0),
                    thumbs_up=int(u or 0),
                    thumbs_down=int(d or 0),
                    regenerate=int(r or 0),
                    score_liquido=_score_liquido(int(u or 0), int(d or 0)),
                )
            )
        return items

    @staticmethod
    def _timeseries(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        company: Optional[str],
    ) -> list[TimeseriesPoint]:
        bucket = func.date_trunc("day", MessageFeedback.created_at).label("bucket")
        up = func.sum(
            case((MessageFeedback.action == "thumbs_up", 1), else_=0)
        ).label("up")
        down = func.sum(
            case((MessageFeedback.action == "thumbs_down", 1), else_=0)
        ).label("down")
        regen = func.sum(
            case((MessageFeedback.action == "regenerate", 1), else_=0)
        ).label("regen")

        q = AnalyticsService._base_feedback_query(
            db, start, end, agent_id, company
        ).with_entities(bucket, up, down, regen)
        q = q.group_by(literal_column("bucket")).order_by(literal_column("bucket"))

        return [
            TimeseriesPoint(
                bucket=b.strftime("%Y-%m-%d") if b else "",
                thumbs_up=int(u or 0),
                thumbs_down=int(d or 0),
                regenerate=int(r or 0),
            )
            for b, u, d, r in q.all()
        ]

    @staticmethod
    def _top_users(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        company: Optional[str],
        limit: int = 10,
    ) -> list[TopUserItem]:
        up = func.sum(
            case((MessageFeedback.action == "thumbs_up", 1), else_=0)
        ).label("up")
        down = func.sum(
            case((MessageFeedback.action == "thumbs_down", 1), else_=0)
        ).label("down")
        regen = func.sum(
            case((MessageFeedback.action == "regenerate", 1), else_=0)
        ).label("regen")

        q = AnalyticsService._base_feedback_query(
            db, start, end, agent_id, company
        ).with_entities(
            User.id,
            User.email,
            User.first_name,
            User.last_name,
            User.company_name,
            func.count(MessageFeedback.id).label("total"),
            up,
            down,
            regen,
        )
        # garante o join (se company filtrou já houve, mas adicionar de novo é seguro com `isouter=False`)
        if not company:
            q = q.join(User, User.id == MessageFeedback.user_id)
        q = q.group_by(
            User.id,
            User.email,
            User.first_name,
            User.last_name,
            User.company_name,
        )
        q = q.order_by(func.count(MessageFeedback.id).desc()).limit(limit)

        return [
            TopUserItem(
                user_id=uid,
                email=email,
                first_name=fn,
                last_name=ln,
                company_name=ph,
                total=int(total or 0),
                thumbs_up=int(u or 0),
                thumbs_down=int(d or 0),
                regenerate=int(r or 0),
            )
            for uid, email, fn, ln, ph, total, u, d, r in q.all()
        ]

    @staticmethod
    def _top_companies(
        db: Session,
        start: datetime,
        end: datetime,
        agent_id: Optional[int],
        limit: int = 10,
    ) -> list[TopCompanyItem]:
        q = (
            db.query(
                User.company_name,
                func.count(func.distinct(MessageFeedback.user_id)).label("users"),
                func.count(MessageFeedback.id).label("total"),
            )
            .join(MessageFeedback, MessageFeedback.user_id == User.id)
            .filter(
                MessageFeedback.created_at >= start,
                MessageFeedback.created_at <= end,
                User.company_name.isnot(None),
            )
        )
        if agent_id is not None:
            q = q.filter(MessageFeedback.agent_id == agent_id)
        q = (
            q.group_by(User.company_name)
            .order_by(func.count(MessageFeedback.id).desc())
            .limit(limit)
        )
        return [
            TopCompanyItem(
                company_name=name,
                users=int(users or 0),
                total=int(total or 0),
            )
            for name, users, total in q.all()
            if name
        ]

    @staticmethod
    def _negative_summary(
        db: Session,
        start,
        end,
        agent_id,
        company,
    ) -> NegativeFeedbackSummary:
        """Agrega counts de feedback negativo com metadata + top tags.
        Usa SQL puro para `jsonb_array_elements_text` e `FILTER` clauses."""
        conditions = [
            "mf.action = 'thumbs_down'",
            "mf.created_at >= :start",
            "mf.created_at <= :end",
        ]
        params = {"start": start, "end": end}
        if agent_id is not None:
            conditions.append("mf.agent_id = :agent_id")
            params["agent_id"] = agent_id
        if company:
            conditions.append("u.company_name = :company")
            params["company"] = company
        where_clause = " AND ".join(conditions)

        summary_sql = text(
            f"""
            SELECT
              COUNT(*) FILTER (WHERE mf.metadata IS NOT NULL) AS with_metadata,
              COUNT(*) FILTER (
                  WHERE mf.metadata->>'comment' IS NOT NULL
                    AND mf.metadata->>'comment' <> ''
              ) AS with_comment
            FROM message_feedback mf
            LEFT JOIN users u ON u.id = mf.user_id
            WHERE {where_clause}
            """
        )
        row = db.execute(summary_sql, params).one()

        tag_sql = text(
            f"""
            SELECT tag, COUNT(*)::int AS count
            FROM message_feedback mf
            LEFT JOIN users u ON u.id = mf.user_id
            CROSS JOIN LATERAL jsonb_array_elements_text(mf.metadata->'tags') AS t(tag)
            WHERE {where_clause}
              AND mf.metadata ? 'tags'
            GROUP BY tag
            ORDER BY count DESC
            LIMIT 10
            """
        )
        tag_rows = db.execute(tag_sql, params).all()

        return NegativeFeedbackSummary(
            with_metadata=int(row.with_metadata or 0),
            with_comment=int(row.with_comment or 0),
            top_tags=[NegativeTagItem(tag=r[0], count=int(r[1])) for r in tag_rows],
        )

    @staticmethod
    def _governance(db: Session) -> GovernanceCounters:
        users_total = db.query(func.count(User.id)).scalar() or 0
        users_active = (
            db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar()
            or 0
        )
        users_admin = (
            db.query(func.count(User.id)).filter(User.is_admin.is_(True)).scalar()
            or 0
        )
        users_must_change = (
            db.query(func.count(User.id))
            .filter(User.must_change_password.is_(True))
            .scalar()
            or 0
        )

        # users sem nenhum agente (nem direto nem por grupo)
        users_with_direct = db.query(UserAgent.user_id).distinct().subquery()
        users_with_group_agent = (
            db.query(UserGroup.user_id)
            .join(AgentGroup, AgentGroup.group_id == UserGroup.group_id)
            .distinct()
            .subquery()
        )
        users_without_agent = (
            db.query(func.count(User.id))
            .filter(
                User.is_active.is_(True),
                User.id.notin_(db.query(users_with_direct.c.user_id)),
                User.id.notin_(db.query(users_with_group_agent.c.user_id)),
            )
            .scalar()
            or 0
        )

        agents_total = (
            db.query(func.count(Agent.id)).filter(Agent.is_active.is_(True)).scalar()
            or 0
        )
        # agentes sem qualquer atribuição (nem direta, nem por grupo)
        agents_with_direct = db.query(UserAgent.agent_id).distinct().subquery()
        agents_with_group = db.query(AgentGroup.agent_id).distinct().subquery()
        agents_without_users = (
            db.query(func.count(Agent.id))
            .filter(
                Agent.is_active.is_(True),
                Agent.id.notin_(db.query(agents_with_direct.c.agent_id)),
                Agent.id.notin_(db.query(agents_with_group.c.agent_id)),
            )
            .scalar()
            or 0
        )

        groups_total = db.query(func.count(Group.id)).scalar() or 0

        pending_tokens = (
            db.query(func.count(PasswordSetupToken.id))
            .filter(
                PasswordSetupToken.is_used.is_(False),
                PasswordSetupToken.expires_at >= datetime.now(timezone.utc),
            )
            .scalar()
            or 0
        )

        return GovernanceCounters(
            users_total=int(users_total),
            users_active=int(users_active),
            users_admin=int(users_admin),
            users_without_agent=int(users_without_agent),
            users_must_change_password=int(users_must_change),
            agents_total=int(agents_total),
            agents_without_users=int(agents_without_users),
            groups_total=int(groups_total),
            pending_setup_tokens=int(pending_tokens),
        )

    @staticmethod
    def dashboard(
        db: Session,
        window: str = "30d",
        agent_id: Optional[int] = None,
        company: Optional[str] = None,
    ) -> AnalyticsDashboardResponse:
        if window not in WINDOW_DAYS:
            window = "30d"
        start, end, days = _resolve_window(window)

        return AnalyticsDashboardResponse(
            window=window,
            window_start=start,
            window_end=end,
            kpis=AnalyticsService._kpis(db, start, end, agent_id, company, days),
            agents=AnalyticsService._agent_ranking(
                db, start, end, agent_id, company
            ),
            timeseries=AnalyticsService._timeseries(
                db, start, end, agent_id, company
            ),
            top_users=AnalyticsService._top_users(
                db, start, end, agent_id, company
            ),
            top_companies=AnalyticsService._top_companies(
                db, start, end, agent_id
            ),
            governance=AnalyticsService._governance(db),
            negative_summary=AnalyticsService._negative_summary(
                db, start, end, agent_id, company
            ),
        )

    @staticmethod
    def feedback_queue(
        db: Session,
        action: Optional[str] = "thumbs_down",
        limit: int = 20,
        offset: int = 0,
        agent_id: Optional[int] = None,
        company: Optional[str] = None,
        has_metadata: bool = False,
    ) -> FeedbackQueueResponse:
        q = (
            db.query(
                MessageFeedback.id,
                MessageFeedback.user_id,
                User.email,
                User.first_name,
                User.last_name,
                User.company_name,
                MessageFeedback.agent_id,
                Agent.name.label("agent_name"),
                MessageFeedback.action,
                MessageFeedback.user_prompt,
                MessageFeedback.agent_response,
                MessageFeedback.extra_metadata,
                MessageFeedback.external_session_id,
                MessageFeedback.created_at,
            )
            .join(User, User.id == MessageFeedback.user_id)
            .join(Agent, Agent.id == MessageFeedback.agent_id)
        )
        if action and action != "all":
            q = q.filter(MessageFeedback.action == action)
        if agent_id is not None:
            q = q.filter(MessageFeedback.agent_id == agent_id)
        if company:
            q = q.filter(User.company_name == company)
        if has_metadata:
            q = q.filter(MessageFeedback.extra_metadata.isnot(None))

        total = q.with_entities(func.count(MessageFeedback.id)).scalar() or 0

        rows = (
            q.order_by(MessageFeedback.created_at.desc())
            .limit(limit)
            .offset(offset)
            .all()
        )
        items = [
            FeedbackQueueItem(
                id=r[0],
                user_id=r[1],
                user_email=r[2],
                user_first_name=r[3],
                user_last_name=r[4],
                company_name=r[5],
                agent_id=r[6],
                agent_name=r[7],
                action=r[8],
                user_prompt=r[9],
                agent_response=r[10],
                metadata=r[11],
                external_session_id=r[12],
                created_at=r[13],
            )
            for r in rows
        ]
        return FeedbackQueueResponse(
            items=items, total=int(total), limit=limit, offset=offset
        )
