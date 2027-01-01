"""Firebase account synchronization and current-user routes."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db, get_firebase_claims
from app.models.user import User
from app.schemas.auth import AuthSyncResponse, UserProfile
from app.services.auth_service import delete_account, record_logout, sync_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/sync", response_model=AuthSyncResponse)
async def auth_sync(
	claims: dict[str, object] = Depends(get_firebase_claims),
	db: AsyncSession = Depends(get_db),
) -> AuthSyncResponse:
	user = await sync_user(db, claims)
	return AuthSyncResponse(user=UserProfile.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def auth_logout(
	user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> Response:
	await record_logout(db, user)
	return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UserProfile)
async def auth_me(user: User = Depends(get_current_user)) -> User:
	return user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def auth_delete_me(
	claims: dict[str, object] = Depends(get_firebase_claims),
	user: User = Depends(get_current_user),
	db: AsyncSession = Depends(get_db),
) -> Response:
	await delete_account(db, user, claims)
	return Response(status_code=status.HTTP_204_NO_CONTENT)
