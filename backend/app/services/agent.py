from typing import Optional

from sqlalchemy.orm import Session, joinedload

from models.agents import Agent, AgentSuggestion, UserAgent
from models.groups import UserGroup, AgentGroup
from services.group import GroupService

from schemas.agent import (
    AgentCreate,
    AgentSuggestionCreate,
    AgentSuggestionUpdate,
    AgentUpdate,
)


class AgentService:
    @staticmethod
    def get_agent_by_id(db: Session, agent_id: int) -> Optional[Agent]:
        return db.query(Agent).filter(Agent.id == agent_id, Agent.is_active).first()

    @staticmethod
    def list_agents(db: Session, skip: int = 0, limit: int = 100):
        return db.query(Agent).filter(Agent.is_active).offset(skip).limit(limit).all()

    @staticmethod
    def create_agent(db: Session, agent_data: AgentCreate) -> Agent:
        db_agent = Agent(
            name=agent_data.name,
            api_url=agent_data.api_url,
            api_token=agent_data.api_token,
            app_name=agent_data.app_name,
            description=agent_data.description,
            default_timeout=agent_data.default_timeout,
            max_retries=agent_data.max_retries,
        )
        db.add(db_agent)
        db.commit()
        db.refresh(db_agent)
        return db_agent

    @staticmethod
    def update_agent(
        db: Session,
        agent_id: int,
        agent_data: AgentUpdate,
    ) -> Optional[Agent]:
        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        if not agent:
            return None

        update_data = agent_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(agent, field, value)

        db.commit()
        db.refresh(agent)
        return agent

    @staticmethod
    def delete_agent(db: Session, agent_id: int) -> bool:
        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        if not agent:
            return False

        agent.is_active = False
        db.commit()
        return True

    @staticmethod
    def user_has_agent_access(db: Session, user_id: int, agent_id: int) -> bool:
        
        individual_access = (
            db.query(UserAgent)
            .filter(
                UserAgent.user_id == user_id,
                UserAgent.agent_id == agent_id,
            )
            .first()
        )
        
        if individual_access:
            return True
        
        group_access = (
            db.query(AgentGroup)
            .join(UserGroup, UserGroup.group_id == AgentGroup.group_id)
            .filter(
                UserGroup.user_id == user_id,
                AgentGroup.agent_id == agent_id,
            )
            .first()
        )
        
        return group_access is not None

    @staticmethod
    def list_user_agents(db: Session, user_id: int) -> dict:
        
        individual_agents = (
            db.query(UserAgent)
            .options(joinedload(UserAgent.agent))
            .join(Agent)
            .filter(
                UserAgent.user_id == user_id,
                Agent.is_active == True,
            )
            .order_by(UserAgent.is_default.desc())
            .all()
        )
        
        individual_agent_ids = {ua.agent_id for ua in individual_agents}
        
        group_agents = (
            db.query(Agent)
            .join(AgentGroup, AgentGroup.agent_id == Agent.id)
            .join(UserGroup, UserGroup.group_id == AgentGroup.group_id)
            .filter(
                UserGroup.user_id == user_id,
                Agent.is_active == True,
            )
            .distinct()
            .all()
        )
        
        group_agents_filtered = [
            agent for agent in group_agents 
            if agent.id not in individual_agent_ids
        ]
        
        all_agent_ids = individual_agent_ids | {a.id for a in group_agents_filtered}
        
        return {
            "individual": individual_agents,
            "from_groups": group_agents_filtered,
            "all_agent_ids": all_agent_ids,
        }

    @staticmethod
    def assign_agent_to_user(
        db: Session,
        user_id: int,
        agent_id: int,
        is_default: bool = False,
    ) -> UserAgent:
        existing = (
            db.query(UserAgent)
            .filter(
                UserAgent.user_id == user_id,
                UserAgent.agent_id == agent_id,
            )
            .first()
        )
        if existing:
            return None

        if is_default:
            db.query(UserAgent).filter(
                UserAgent.user_id == user_id,
                UserAgent.is_default,
            ).update({"is_default": False})

        user_agent = UserAgent(
            user_id=user_id,
            agent_id=agent_id,
            is_default=is_default,
        )
        db.add(user_agent)
        db.commit()
        db.refresh(user_agent)
        return user_agent

    @staticmethod
    def remove_agent_from_user(
        db: Session,
        user_id: int,
        agent_id: int,
    ) -> bool:
        user_agent = (
            db.query(UserAgent)
            .filter(
                UserAgent.user_id == user_id,
                UserAgent.agent_id == agent_id,
            )
            .first()
        )
        if not user_agent:
            return False

        db.delete(user_agent)
        db.commit()
        return True

    @staticmethod
    def get_user_default_agent(
        db: Session,
        user_id: int,
    ) -> Optional[Agent]:
        user_agent = (
            db.query(UserAgent)
            .options(joinedload(UserAgent.agent))
            .join(Agent)
            .filter(
                UserAgent.user_id == user_id,
                UserAgent.is_default,
                Agent.is_active,
            )
            .first()
        )
        if user_agent:
            return user_agent.agent
        return None

    @staticmethod
    def create_agent_suggestion(
        db: Session,
        suggestion_data: AgentSuggestionCreate,
    ) -> AgentSuggestion:
        agent = db.query(Agent).filter(Agent.id == suggestion_data.agent_id).first()
        suggestion = AgentSuggestion(
            name=suggestion_data.name,
            description=suggestion_data.description,
            agent_id=agent.id,
        )
        db.add(suggestion)
        db.commit()
        db.refresh(suggestion)
        return suggestion

    @staticmethod
    def list_agent_suggestions(
        db: Session,
        agent_id: int,
    ):
        return (
            db.query(AgentSuggestion).filter(AgentSuggestion.agent_id == agent_id).all()
        )

    @staticmethod
    def list_all_agent_suggestions(db: Session):
        return db.query(AgentSuggestion).all()

    @staticmethod
    def get_agent_suggestion_by_id(
        db: Session,
        suggestion_id: int,
    ) -> Optional[AgentSuggestion]:
        return (
            db.query(AgentSuggestion)
            .filter(AgentSuggestion.id == suggestion_id)
            .first()
        )

    @staticmethod
    def update_agent_suggestion(
        db: Session,
        suggestion_id: int,
        suggestion_data: AgentSuggestionUpdate,
    ) -> Optional[AgentSuggestion]:
        suggestion = (
            db.query(AgentSuggestion)
            .filter(AgentSuggestion.id == suggestion_id)
            .first()
        )
        if not suggestion:
            return None

        update_data = suggestion_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(suggestion, field, value)

        db.commit()
        db.refresh(suggestion)
        return suggestion

    @staticmethod
    def delete_agent_suggestion(
        db: Session,
        suggestion_id: int,
    ) -> bool:
        suggestion = (
            db.query(AgentSuggestion)
            .filter(AgentSuggestion.id == suggestion_id)
            .first()
        )
        if not suggestion:
            return False

        db.delete(suggestion)
        db.commit()
        return True
