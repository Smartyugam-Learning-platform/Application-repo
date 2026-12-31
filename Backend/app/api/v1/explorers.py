"""Authenticated LKG-Class 5 Little Explorers routes (story, experiments, castle, Momo tutor)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.explorers import (
    CastlePlacementRequest,
    CastleStateOut,
    ExperimentCompleteRequest,
    ExplorersStateOut,
    StoryProgressUpdate,
    TutorRequest,
    TutorResponse,
)
from app.services import explorers_service

router = APIRouter(prefix="/learning/explorers", tags=["explorers"])


@router.get("/state", response_model=ExplorersStateOut)
async def get_explorers_state(
    grade_code: str | None = Query(default=None, max_length=20),
    board: str | None = Query(default=None, max_length=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExplorersStateOut:
    return await explorers_service.get_state(
        db, user.id, grade_code=grade_code, board=board
    )


@router.put("/story-progress", response_model=ExplorersStateOut)
async def update_story_progress(
    payload: StoryProgressUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExplorersStateOut:
    return await explorers_service.update_story_progress(db, user.id, payload)


@router.post("/experiments", response_model=ExplorersStateOut)
async def complete_experiment(
    payload: ExperimentCompleteRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExplorersStateOut:
    return await explorers_service.complete_experiment(db, user.id, payload)


@router.get("/castle", response_model=CastleStateOut)
async def get_castle_state(
    grade_code: str | None = Query(default=None, max_length=20),
    board: str | None = Query(default=None, max_length=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CastleStateOut:
    state = await explorers_service.get_state(
        db, user.id, grade_code=grade_code, board=board
    )
    return state.castle


@router.post("/castle/placements", response_model=ExplorersStateOut)
async def place_castle_part(
    payload: CastlePlacementRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExplorersStateOut:
    return await explorers_service.update_castle(db, user.id, payload)


@router.post("/tutor", response_model=TutorResponse)
async def ask_momo_tutor(
    payload: TutorRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TutorResponse:
    return await explorers_service.ask_momo(db, user.id, payload)
