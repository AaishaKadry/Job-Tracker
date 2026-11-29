import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.models import AuthSession, User

ACCESS_TOKEN_COOKIE = "jobtrack_access"
ACCESS_TOKEN_LIFETIME = timedelta(minutes=30)
TOKEN_ISSUER = "jobtrack"
password_hasher = PasswordHasher()
dummy_password_hash = password_hasher.hash(secrets.token_urlsafe(32))


def signing_key() -> str:
    key = os.getenv("JWT_SECRET_KEY", "")
    if len(key) < 32:
        raise ApiError(
            503,
            "AUTHENTICATION_NOT_CONFIGURED",
            "JWT_SECRET_KEY must contain at least 32 characters.",
        )
    return key


def cookie_secure() -> bool:
    configured = os.getenv("AUTH_COOKIE_SECURE")
    if configured is None:
        return os.getenv("APP_ENV", "production").lower() != "development"
    normalized = configured.strip().lower()
    if normalized in {"1", "true", "yes"}:
        return True
    if normalized in {"0", "false", "no"}:
        return False
    raise ApiError(
        503,
        "AUTHENTICATION_NOT_CONFIGURED",
        "AUTH_COOKIE_SECURE must be set to true or false.",
    )


def csrf_token_for_session(session_id: UUID) -> str:
    message = f"jobtrack-csrf:{session_id}".encode()
    return hmac.new(signing_key().encode(), message, hashlib.sha256).hexdigest()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except (InvalidHashError, VerificationError, VerifyMismatchError):
        return False


def create_access_session(
    session: Session, user: User
) -> tuple[str, AuthSession, str]:
    now = datetime.now(timezone.utc)
    expires_at = now + ACCESS_TOKEN_LIFETIME
    auth_session = AuthSession(
        id=uuid4(),
        user_id=user.id,
        expires_at=expires_at,
    )
    session.add(auth_session)
    session.flush()
    token = jwt.encode(
        {
            "sub": str(user.id),
            "jti": str(auth_session.id),
            "iat": now,
            "exp": expires_at,
            "iss": TOKEN_ISSUER,
        },
        signing_key(),
        algorithm="HS256",
    )
    return token, auth_session, csrf_token_for_session(auth_session.id)


def decode_access_token(token: str) -> tuple[UUID, UUID]:
    try:
        claims = jwt.decode(
            token,
            signing_key(),
            algorithms=["HS256"],
            issuer=TOKEN_ISSUER,
            options={"require": ["exp", "iat", "sub", "jti", "iss"]},
        )
        return UUID(claims["sub"]), UUID(claims["jti"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise ApiError(401, "INVALID_ACCESS_TOKEN", "Authentication is required.")


def register_user(
    session: Session, email: str, password: str
) -> tuple[User, str, AuthSession, str]:
    user = User(email=email, password_hash=hash_password(password))
    session.add(user)
    try:
        session.flush()
    except IntegrityError:
        session.rollback()
        raise ApiError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.")

    token, auth_session, csrf_token = create_access_session(session, user)
    session.commit()
    session.refresh(user)
    return user, token, auth_session, csrf_token


def authenticate_user(
    session: Session, email: str, password: str
) -> tuple[User, str, AuthSession, str]:
    user = session.scalar(select(User).where(User.email == email))
    candidate_hash = user.password_hash if user else dummy_password_hash
    if not verify_password(candidate_hash, password) or user is None:
        raise ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")

    token, auth_session, csrf_token = create_access_session(session, user)
    session.commit()
    session.refresh(user)
    return user, token, auth_session, csrf_token


def verify_csrf_token(session_id: UUID, supplied_token: str | None) -> bool:
    if supplied_token is None:
        return False
    try:
        expected = csrf_token_for_session(session_id)
    except ApiError:
        return False
    return secrets.compare_digest(expected, supplied_token)
