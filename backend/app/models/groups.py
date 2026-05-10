from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from config.database import Base


class Group(Base):
    __tablename__ = "groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, unique=True)
    description = Column(String(1024), nullable=True)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    users = relationship("User", secondary="user_groups", back_populates="groups")
    agents = relationship("Agent", secondary="agent_groups", back_populates="groups")

    def __str__(self):
        return self.name


class UserGroup(Base):
    __tablename__ = "user_groups"
    __table_args__ = (UniqueConstraint("user_id", "group_id", name="uix_user_group"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    group_id = Column(
        Integer, ForeignKey("groups.id", ondelete="CASCADE"), nullable=False
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


    def __str__(self):
        return f"UserGroup(user_id={self.user_id}, group_id={self.group_id})"

    def __repr__(self):
        return f"<UserGroup(id={self.id}, user_id={self.user_id}, group_id={self.group_id})>"


class AgentGroup(Base):
    __tablename__ = "agent_groups"
    __table_args__ = (UniqueConstraint("agent_id", "group_id", name="uix_agent_group"),)

    id = Column(Integer, primary_key=True, index=True)
    agent_id = Column(
        Integer, ForeignKey("agents.id", ondelete="CASCADE"), nullable=False
    )
    group_id = Column(
        Integer, ForeignKey("groups.id", ondelete="CASCADE"), nullable=False
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def __str__(self):
        return f"AgentGroup(agent_id={self.agent_id}, group_id={self.group_id})"

    def __repr__(self):
        return f"<AgentGroup(id={self.id}, agent_id={self.agent_id}, group_id={self.group_id})>"