"""enforce unique positions within boards and columns

Revision ID: 002
Revises: 001
Create Date: 2026-05-23
"""

from typing import Sequence, Union

from alembic import op


revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        WITH ranked AS (
            SELECT
                id,
                ROW_NUMBER() OVER (
                    PARTITION BY board_id
                    ORDER BY position, created_at, id
                ) AS new_position
            FROM columns
        )
        UPDATE columns AS target
        SET position = ranked.new_position
        FROM ranked
        WHERE target.id = ranked.id
          AND target.position <> ranked.new_position
        """
    )
    op.execute(
        """
        WITH ranked AS (
            SELECT
                id,
                ROW_NUMBER() OVER (
                    PARTITION BY column_id
                    ORDER BY position, created_at, id
                ) AS new_position
            FROM tasks
        )
        UPDATE tasks AS target
        SET position = ranked.new_position
        FROM ranked
        WHERE target.id = ranked.id
          AND target.position <> ranked.new_position
        """
    )
    op.create_unique_constraint(
        "uq_columns_board_position",
        "columns",
        ["board_id", "position"],
        deferrable=True,
        initially="DEFERRED",
    )
    op.create_unique_constraint(
        "uq_tasks_column_position",
        "tasks",
        ["column_id", "position"],
        deferrable=True,
        initially="DEFERRED",
    )


def downgrade() -> None:
    op.drop_constraint("uq_tasks_column_position", "tasks", type_="unique")
    op.drop_constraint("uq_columns_board_position", "columns", type_="unique")
