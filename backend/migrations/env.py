from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool
from sqlalchemy.engine import Connection, make_url

from app.config import settings
from app.database import Base
from app.models import (  # noqa: F401 - register models with metadata
    Board,
    BoardMember,
    Column,
    Notification,
    Tag,
    Task,
    TaskAssignee,
    TaskTag,
    User,
)

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


def migration_database_url() -> str:
    database_url = make_url(settings.DATABASE_URL)
    if database_url.drivername == "postgresql+asyncpg":
        database_url = database_url.set(drivername="postgresql")
    return database_url.render_as_string(hide_password=False)


config.set_main_option("sqlalchemy.url", migration_database_url())

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        do_run_migrations(connection)


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
