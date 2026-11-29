from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database import get_db_session
from app.errors import ApiError
from app.models import AuthSession, User
from app.schemas import (
    ApiResponse,
    AuthLoginRequest,
    AuthRegisterRequest,
    AuthSessionRead,
)
from app.services import auth
from app.services.auth import ACCESS_TOKEN_COOKIE

router = APIRouter(prefix="/api/auth", tags=["authentication"])


def set_access_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE,
        value=token,
        max_age=int(auth.ACCESS_TOKEN_LIFETIME.total_seconds()),
        httponly=True,
        secure=auth.cookie_secure(),
        samesite="lax",
        path="/",
    )


def clear_access_cookie(response: Response) -> None:
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE,
        httponly=True,
        secure=auth.cookie_secure(),
        samesite="lax",
        path="/",
    )


def session_response(user: User, csrf_token: str) -> dict[str, object]:
    return {"data": {"user": user, "csrf_token": csrf_token}}


@router.post(
    "/register",
    response_model=ApiResponse[AuthSessionRead],
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: AuthRegisterRequest,
    response: Response,
    session: Session = Depends(get_db_session),
) -> dict[str, object]:
    user, token, _, csrf_token = auth.register_user(
        session, payload.email, payload.password
    )
    set_access_cookie(response, token)
    return session_response(user, csrf_token)


@router.post("/login", response_model=ApiResponse[AuthSessionRead])
def login(
    payload: AuthLoginRequest,
    response: Response,
    session: Session = Depends(get_db_session),
) -> dict[str, object]:
    user, token, _, csrf_token = auth.authenticate_user(
        session, payload.email, payload.password
    )
    set_access_cookie(response, token)
    return session_response(user, csrf_token)


@router.get("/me", response_model=ApiResponse[AuthSessionRead])
def current_session(
    request: Request,
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    auth_session = getattr(request.state, "auth_session", None)
    if not isinstance(auth_session, AuthSession):
        raise ApiError(401, "INVALID_ACCESS_TOKEN", "Authentication is required.")
    return session_response(user, auth.csrf_token_for_session(auth_session.id))


@router.post("/logout", response_model=ApiResponse[dict[str, bool]])
def logout(
    request: Request,
    response: Response,
    session: Session = Depends(get_db_session),
) -> dict[str, object]:
    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if token:
        try:
            user_id, session_id = auth.decode_access_token(token)
        except ApiError:
            pass
        else:
            auth_session = session.get(AuthSession, session_id)
            if (
                auth_session is not None
                and auth_session.user_id == user_id
                and auth_session.revoked_at is None
            ):
                if auth_session.expires_at <= datetime.now(timezone.utc):
                    clear_access_cookie(response)
                    return {"data": {"logged_out": True}}
                if not auth.verify_csrf_token(
                    auth_session.id, request.headers.get("X-CSRF-Token")
                ):
                    raise ApiError(
                        403,
                        "CSRF_VALIDATION_FAILED",
                        "The request could not be verified.",
                    )
                auth_session.revoked_at = datetime.now(timezone.utc)
                session.commit()
    clear_access_cookie(response)
    return {"data": {"logged_out": True}}
