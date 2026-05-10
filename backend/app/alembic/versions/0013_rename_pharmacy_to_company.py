"""rename pharmacy_* columns to company_*

Revision ID: 0013
Revises: 0012
Create Date: 2026-05-04 20:30:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '0013'
down_revision: Union[str, Sequence[str], None] = '0012'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column('users', 'pharmacy_code', new_column_name='company_code')
    op.alter_column('users', 'pharmacy_name', new_column_name='company_name')


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column('users', 'company_name', new_column_name='pharmacy_name')
    op.alter_column('users', 'company_code', new_column_name='pharmacy_code')
