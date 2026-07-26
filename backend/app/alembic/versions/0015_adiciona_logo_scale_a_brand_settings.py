"""adiciona logo_scale a brand_settings

Revision ID: 0015
Revises: 0014
Create Date: 2026-07-26 16:24:32

Escala de exibição dos logos em percentagem (50–200); NULL = 100%.
Configurável na área /admin/rebranding.
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0015"
down_revision: Union[str, Sequence[str], None] = "0014"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "brand_settings", sa.Column("logo_scale", sa.Integer(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("brand_settings", "logo_scale")
