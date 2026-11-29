from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db_session
from app.errors import ApiError
from app.models import AuthSession, User
from app.services import auth
from app.services.auth import ACCESS_TOKEN_COOKIE


def _resolve_authenticated_session(
    request: Request, session: Session
) -> tuple[User, AuthSession]:
    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if not token:
        raise ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.")

    user_id, session_id = auth.decode_access_token(token)
    now = datetime.now(timezone.utc)
    auth_session = session.scalar(
        select(AuthSession).where(
            AuthSession.id == session_id,
            AuthSession.user_id == user_id,
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > now,
        )
    )
    if auth_session is None:
        raise ApiError(401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.")

    if request.method not in {"GET", "HEAD", "OPTIONS"} and not auth.verify_csrf_token(
        auth_session.id, request.headers.get("X-CSRF-Token")
    ):
        raise ApiError(403, "CSRF_VALIDATION_FAILED", "The request could not be verified.")

    user = session.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise ApiError(401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.")
    request.state.auth_session = auth_session
    return user, auth_session


def get_current_user(
    request: Request,
    session: Annotated[Session, Depends(get_db_session)],
) -> User:
    user, _ = _resolve_authenticated_session(request, session)
    return user
