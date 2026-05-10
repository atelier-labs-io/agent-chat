from config.database import Base
from sqlalchemy import Boolean, Column, DateTime, Integer, String, select
from sqlalchemy.orm import column_property, relationship
from sqlalchemy.sql import func


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=True)
    nif = Column(String(9), unique=True, nullable=True)
    company_code = Column(String(6), unique=True, nullable=True)
    company_name = Column(String(255), nullable=True)
    hashed_password = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    is_admin = Column(Boolean, default=False)
    must_change_password = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user_agents = relationship("UserAgent", back_populates="user")
    groups = relationship("Group", secondary="user_groups", back_populates="users")
    password_setup_tokens = relationship(
        "PasswordSetupToken", back_populates="user", cascade="all, delete-orphan"
    )

    def __str__(self) -> str:
        return self.email

    def __repr__(self):
        return f"<User(id={self.id}, email='{self.email}', first_name='{self.first_name}')>"


from models.groups import Group, UserGroup  # noqa: E402

User.group_names = column_property(
    select(func.string_agg(Group.name, ", "))
    .select_from(UserGroup.__table__.join(Group, Group.id == UserGroup.group_id))
    .where(UserGroup.user_id == User.id)
    .correlate(User)
    .scalar_subquery()
)
