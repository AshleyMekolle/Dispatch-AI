"""Add workflow_versions.run_started_at, so an approved version runs only once.

Versions that already ran are filled in from their first execution. Without
that, every plan sent before this migration could be sent one more time.

Revision ID: 0003
Revises: 2c7e64a204c5
Create Date: 2026-12-25

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003"
down_revision: str | Sequence[str] | None = "2c7e64a204c5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("workflow_versions", sa.Column("run_started_at", sa.DateTime(), nullable=True))
    # started_at is naive UTC; created_at has a timezone, so convert it first.
    op.execute(
        """
        UPDATE workflow_versions AS version
        SET run_started_at = first_run.started_at
        FROM (
            SELECT workflow_version_id,
                   MIN(COALESCE(started_at, created_at AT TIME ZONE 'UTC')) AS started_at
            FROM executions
            GROUP BY workflow_version_id
        ) AS first_run
        WHERE first_run.workflow_version_id = version.id
        """
    )


def downgrade() -> None:
    op.drop_column("workflow_versions", "run_started_at")
