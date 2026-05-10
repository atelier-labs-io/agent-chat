"""add_new_columns_to_user

Revision ID: 0011
Revises: 0010
Create Date: 2026-04-07 08:24:20.477216

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0011'
down_revision: Union[str, Sequence[str], None] = '0010'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('nif', sa.String(length=9), nullable=True))
    op.add_column('users', sa.Column('pharmacy_code', sa.String(length=6), nullable=True))
    op.add_column('users', sa.Column('pharmacy_name', sa.String(length=255), nullable=True))
    op.create_unique_constraint(None, 'users', ['pharmacy_code'])
    op.create_unique_constraint(None, 'users', ['nif'])
    # ### end Alembic commands ###


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(None, 'users', type_='unique')
    op.drop_constraint(None, 'users', type_='unique')
    op.drop_column('users', 'pharmacy_name')
    op.drop_column('users', 'pharmacy_code')
    op.drop_column('users', 'nif')
    # ### end Alembic commands ###
