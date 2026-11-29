import os
import ssl
from collections.abc import Generator
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def get_database_url() -> str:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL is not set. Copy .env.example to .env and configure "
            "a PostgreSQL connection URL."
        )
    url = make_url(database_url)
    if url.get_backend_name() != "postgresql":
        raise RuntimeError("DATABASE_URL must use a PostgreSQL connection URL.")
    sslmode = url.query.get("sslmode")
    if sslmode is not None:
        if sslmode.lower() not in {"require", "verify-ca", "verify-full"}:
            raise RuntimeError(
                "DATABASE_URL sslmode must require TLS; use DATABASE_SSL=true "
                "and remove unsupported sslmode values."
            )
        if not database_ssl_enabled():
            raise RuntimeError(
                "DATABASE_URL requests TLS; set DATABASE_SSL=true to enable "
                "certificate-verified PostgreSQL connections."
            )
    query = {
        key: value
        for key, value in url.query.items()
        if key not in {"sslmode", "channel_binding"}
    }
    url = url.set(
        drivername="postgresql+pg8000",
        query=query,
    )
    return url.render_as_string(hide_password=False)


def database_ssl_enabled() -> bool:
    configured = os.getenv("DATABASE_SSL", "false").strip().lower()
    if configured in {"1", "true", "yes"}:
        return True
    if configured in {"0", "false", "no"}:
        return False
    raise RuntimeError("DATABASE_SSL must be set to true or false.")


def get_database_connect_args() -> dict[str, ssl.SSLContext]:
    if not database_ssl_enabled():
        return {}
    return {"ssl_context": ssl.create_default_context()}


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    return create_engine(
        get_database_url(),
        echo=os.getenv("DATABASE_ECHO", "false").lower() == "true",
        pool_pre_ping=True,
        connect_args=get_database_connect_args(),
    )


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(), autoflush=False, expire_on_commit=False)


def get_db_session() -> Generator[Session, None, None]:
    with get_session_factory()() as session:
        yield session
