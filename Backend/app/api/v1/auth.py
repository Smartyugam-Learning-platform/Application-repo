"""Firebase account synchronization and current-user routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db, get_firebase_claims
from app.models.user import User
from app.schemas.auth import AuthSyncResponse, UserProfile
from app.services.auth_service import sync_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/sync", response_model=AuthSyncResponse)
async def auth_sync(
	claims: dict[str, object] = Depends(get_firebase_claims),
	db: AsyncSession = Depends(get_db),
) -> AuthSyncResponse:
	user = await sync_user(db, claims)
	return AuthSyncResponse(user=UserProfile.model_validate(user))


@router.get("/me", response_model=UserProfile)
async def auth_me(user: User = Depends(get_current_user)) -> User:
	return user
