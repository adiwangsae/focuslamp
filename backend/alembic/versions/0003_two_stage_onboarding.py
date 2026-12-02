"""Add independent two-stage onboarding persistence columns on users.

Revision ID: 0003_two_stage_onboarding
Revises: 0002_device_pairing
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_two_stage_onboarding"
down_revision: Union[str, None] = "0002_device_pairing"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "pre_home_onboarding_completed",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        "users",
        sa.Column(
            "in_home_tutorial_completed",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "in_home_tutorial_completed")
    op.drop_column("users", "pre_home_onboarding_completed")
