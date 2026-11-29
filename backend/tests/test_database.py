import pytest
from sqlalchemy import text

from app.database import (
    database_ssl_enabled,
    get_database_connect_args,
    get_database_url,
    get_engine,
)


def test_database_ssl_configuration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_SSL", "true")
    assert database_ssl_enabled()
    assert (
        get_database_connect_args()["ssl_context"].verify_mode.name
        == "CERT_REQUIRED"
    )

    monkeypatch.setenv("DATABASE_SSL", "false")
    assert not database_ssl_enabled()
    assert get_database_connect_args() == {}

    monkeypatch.setenv("DATABASE_SSL", "sometimes")
    with pytest.raises(RuntimeError, match="DATABASE_SSL must be set"):
        database_ssl_enabled()


def test_sslmode_url_requires_explicit_tls_and_is_normalized(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql://user:password@localhost/jobtrack?sslmode=require&channel_binding=require",
    )
    monkeypatch.setenv("DATABASE_SSL", "false")
    with pytest.raises(RuntimeError, match="set DATABASE_SSL=true"):
        get_database_url()

    monkeypatch.setenv("DATABASE_SSL", "true")
    normalized = get_database_url()
    assert "sslmode" not in normalized
    assert "channel_binding" not in normalized
    assert normalized.startswith("postgresql+pg8000://")


def test_postgresql_connection() -> None:
    try:
        get_database_url()
    except RuntimeError as error:
        pytest.skip(str(error))

    engine = get_engine()
    assert engine.dialect.name == "postgresql"

    with engine.connect() as connection:
        assert connection.scalar(text("SELECT 1")) == 1
