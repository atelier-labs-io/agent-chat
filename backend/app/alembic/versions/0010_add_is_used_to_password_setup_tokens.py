"""add is_used column to password_setup_tokens

Revision ID: 0010
Revises: 0009
Create Date: 2026-03-17 00:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0010"
down_revision: Union[str, None] = "0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Adiciona coluna is_used caso não exista (tabela pode ter sido criada sem ela)
    op.add_column(
        "password_setup_tokens",
        sa.Column("is_used", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("password_setup_tokens", "is_used")
