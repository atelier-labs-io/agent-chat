import logging
from typing import Optional

from models.agents import Agent
from models.groups import AgentGroup, Group, UserGroup
from schemas.group import GroupCreate, GroupUpdate
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


class GroupService:
    @staticmethod
    def create_group(db: Session, group_data: GroupCreate) -> Group:
        db_group = Group(
            name=group_data.name,
            description=group_data.description,
            is_active=(
                group_data.is_active if group_data.is_active is not None else True
            ),
        )
        db.add(db_group)
        db.commit()
        db.refresh(db_group)

        if group_data.agent_ids:
            for agent_id in group_data.agent_ids:
                agent = db.query(Agent).filter(Agent.id == agent_id).first()
                if agent:
                    agent_group = AgentGroup(agent_id=agent_id, group_id=db_group.id)
                    db.add(agent_group)
            db.commit()
            db.refresh(db_group)

        return db_group

    @staticmethod
    def get_group_by_id(db: Session, group_id: int) -> Optional[Group]:
        return db.query(Group).filter(Group.id == group_id).first()

    @staticmethod
    def get_group_by_name(db: Session, name: str) -> Optional[Group]:
        return db.query(Group).filter(Group.name == name).first()

    @staticmethod
    def list_groups(
        db: Session, skip: int = 0, limit: int = 100, active_only: bool = True
    ) -> tuple[list[Group], int]:
        query = db.query(Group)
        if active_only:
            query = query.filter(Group.is_active)

        total = query.count()
        groups = query.order_by(Group.name).offset(skip).limit(limit).all()

        return groups, total

    @staticmethod
    def update_group(
        db: Session, group_id: int, group_data: GroupUpdate
    ) -> Optional[Group]:
        group = db.query(Group).filter(Group.id == group_id).first()
        if not group:
            return None

        update_data = group_data.model_dump(exclude_unset=True, exclude={"agent_ids"})
        for field, value in update_data.items():
            setattr(group, field, value)

        if group_data.agent_ids is not None:
            db.query(AgentGroup).filter(AgentGroup.group_id == group_id).delete()

            for agent_id in group_data.agent_ids:
                agent = db.query(Agent).filter(Agent.id == agent_id).first()
                if agent:
                    agent_group = AgentGroup(agent_id=agent_id, group_id=group_id)
                    db.add(agent_group)

        db.commit()
        db.refresh(group)
        return group

    @staticmethod
    def delete_group(db: Session, group_id: int) -> bool:
        group = db.query(Group).filter(Group.id == group_id).first()
        if not group:
            return False

        group.is_active = False
        db.commit()
        return True

    @staticmethod
    def get_group_agent_ids(db: Session, group_id: int) -> list[int]:
        agent_groups = (
            db.query(AgentGroup.agent_id).filter(AgentGroup.group_id == group_id).all()
        )
        return [ag.agent_id for ag in agent_groups]

    @staticmethod
    def list_group_agents(db: Session, group_id: int) -> list[Agent]:
        return (
            db.query(Agent)
            .join(AgentGroup)
            .filter(
                AgentGroup.group_id == group_id,
                Agent.is_active,
            )
            .order_by(Agent.name)
            .all()
        )

    @staticmethod
    def assign_agent_to_group(
        db: Session, group_id: int, agent_id: int
    ) -> Optional[AgentGroup]:
        existing = (
            db.query(AgentGroup)
            .filter(
                AgentGroup.group_id == group_id,
                AgentGroup.agent_id == agent_id,
            )
            .first()
        )

        if existing:
            return None

        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        if not agent:
            return None

        agent_group = AgentGroup(agent_id=agent_id, group_id=group_id)
        db.add(agent_group)
        db.commit()
        db.refresh(agent_group)
        return agent_group

    @staticmethod
    def remove_agent_from_group(db: Session, group_id: int, agent_id: int) -> bool:
        agent_group = (
            db.query(AgentGroup)
            .filter(
                AgentGroup.group_id == group_id,
                AgentGroup.agent_id == agent_id,
            )
            .first()
        )

        if not agent_group:
            return False

        db.delete(agent_group)
        db.commit()
        return True

    @staticmethod
    def assign_user_to_groups(
        db: Session, user_id: int, group_ids: list[int]
    ) -> list[UserGroup]:
        db.query(UserGroup).filter(UserGroup.user_id == user_id).delete()

        created = []
        for group_id in group_ids:
            group = (
                db.query(Group).filter(Group.id == group_id, Group.is_active).first()
            )

            if group:
                user_group = UserGroup(user_id=user_id, group_id=group_id)
                db.add(user_group)
                created.append(user_group)

        db.commit()

        return created

    @staticmethod
    def add_user_to_group(
        db: Session, user_id: int, group_id: int
    ) -> Optional[UserGroup]:
        existing = (
            db.query(UserGroup)
            .filter(
                UserGroup.user_id == user_id,
                UserGroup.group_id == group_id,
            )
            .first()
        )

        if existing:
            return None

        user_group = UserGroup(user_id=user_id, group_id=group_id)
        db.add(user_group)
        db.commit()
        db.refresh(user_group)

        return user_group

    @staticmethod
    def remove_user_from_group(db: Session, user_id: int, group_id: int) -> bool:
        user_group = (
            db.query(UserGroup)
            .filter(
                UserGroup.user_id == user_id,
                UserGroup.group_id == group_id,
            )
            .first()
        )

        if not user_group:
            return False

        db.delete(user_group)
        db.commit()
        return True

    @staticmethod
    def list_user_groups(db: Session, user_id: int) -> list[Group]:
        return (
            db.query(Group)
            .join(UserGroup)
            .filter(
                UserGroup.user_id == user_id,
                Group.is_active,
            )
            .order_by(Group.name)
            .all()
        )

    @staticmethod
    def get_user_group_ids(db: Session, user_id: int) -> list[int]:
        user_groups = (
            db.query(UserGroup.group_id).filter(UserGroup.user_id == user_id).all()
        )
        return [ug.group_id for ug in user_groups]

    @staticmethod
    def get_group_user_ids(db: Session, group_id: int) -> list[int]:
        """Retorna os IDs de todos os utilizadores de um grupo"""
        user_groups = (
            db.query(UserGroup.user_id).filter(UserGroup.group_id == group_id).all()
        )
        return [ug.user_id for ug in user_groups]

    @staticmethod
    def get_user_agents_from_groups(db: Session, user_id: int) -> list[Agent]:
        return (
            db.query(Agent)
            .join(AgentGroup, AgentGroup.agent_id == Agent.id)
            .join(Group, Group.id == AgentGroup.group_id)
            .join(UserGroup, UserGroup.group_id == Group.id)
            .filter(
                UserGroup.user_id == user_id,
                Group.is_active,
                Agent.is_active,
            )
            .distinct()
            .all()
        )

    @staticmethod
    def user_has_agent_access_via_group(
        db: Session, user_id: int, agent_id: int
    ) -> bool:
        access = (
            db.query(AgentGroup)
            .join(UserGroup, UserGroup.group_id == AgentGroup.group_id)
            .filter(
                UserGroup.user_id == user_id,
                AgentGroup.agent_id == agent_id,
            )
            .first()
        )
        return access is not None
