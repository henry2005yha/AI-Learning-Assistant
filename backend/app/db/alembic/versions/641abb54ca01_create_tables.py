"""create tables

Revision ID: 641abb54ca01
Revises: 39f801184874
Create Date: 2026-03-31 21:29:27.043440

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '641abb54ca01'
down_revision: Union[str, Sequence[str], None] = '39f801184874'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
