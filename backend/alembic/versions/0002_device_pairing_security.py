"""Add secure FocusLamp device pairing metadata.

Revision ID: 0002_device_pairing
Revises: 0001_initial_schema
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_device_pairing"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("devices", sa.Column("setup_id", sa.String(length=120), nullable=True))
    op.add_column(
        "devices",
        sa.Column("pairing_token_hash", sa.String(length=64), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("devices", "pairing_token_hash")
    op.drop_column("devices", "setup_id")
