"""create_message_feedback

Revision ID: 0012
Revises: 0011
Create Date: 2026-05-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0012"
down_revision: Union[str, Sequence[str], None] = "0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "message_feedback",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("agent_id", sa.Integer(), nullable=False),
        sa.Column("external_session_id", sa.String(length=255), nullable=False),
        sa.Column("message_ref", sa.String(length=255), nullable=False),
        sa.Column("action", sa.String(length=32), nullable=False),
        sa.Column("user_prompt", sa.Text(), nullable=True),
        sa.Column("agent_response", sa.Text(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["agent_id"], ["agents.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_message_feedback_id", "message_feedback", ["id"], unique=False
    )
    op.create_index(
        "ix_message_feedback_user_action",
        "message_feedback",
        ["user_id", "action"],
        unique=False,
    )
    op.create_index(
        "ix_message_feedback_agent_action",
        "message_feedback",
        ["agent_id", "action"],
        unique=False,
    )
    op.create_index(
        "ix_message_feedback_session",
        "message_feedback",
        ["external_session_id"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("ix_message_feedback_session", table_name="message_feedback")
    op.drop_index("ix_message_feedback_agent_action", table_name="message_feedback")
    op.drop_index("ix_message_feedback_user_action", table_name="message_feedback")
    op.drop_index("ix_message_feedback_id", table_name="message_feedback")
    op.drop_table("message_feedback")
