"""Business logic for LKG-5 story progress, experiments, castle state, and Momo tutor."""

from datetime import datetime, timezone
import re
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.llm.base import TutorGenerationRequest
from app.ai.llm.factory import get_llm_provider
from app.ai.orchestration.safety import (
    is_safe_tutor_input,
    safe_redirect_message,
    sanitize_tutor_question,
)
from app.core.exceptions import ConflictError, DomainError
from app.core.quota import tutor_quota
from app.core.rate_limit import tutor_rate_limiter
from app.db.repositories import explorers as explorers_repository
from app.db.repositories import learning as learning_repository
from app.models.explorers_state import ExplorersState
from app.schemas.explorers import (
    ALLOWED_EXPERIMENTS,
    CASTLE_PIECE_COUNT,
    LKG_TO_5_CODES,
    CastlePlacementRequest,
    CastleStateOut,
    ExperimentCompleteRequest,
    ExplorersStateOut,
    StoryProgressData,
    StoryProgressUpdate,
    TutorCitation,
    TutorRequest,
    TutorResponse,
)

DEFAULT_EXPLORERS_BOARD = "CBSE"


def _normalize_board(board: str | None) -> str:
    if not board or not board.strip():
        return DEFAULT_EXPLORERS_BOARD
    cleaned = board.strip()
    if "Tamil Nadu" in cleaned:
        return "Tamil Nadu State Board"
    return cleaned


def _validate_lkg_to_5_grade(grade_code: str) -> str:
    normalized = grade_code.strip().lower()
    if normalized not in LKG_TO_5_CODES:
        raise DomainError(
            "Little Explorers endpoints are only available for LKG through Class 5.",
            code="invalid_explorers_grade",
            status_code=422,
        )
    return normalized


async def _resolve_track(
    db: AsyncSession,
    user_id: UUID,
    requested_grade: str | None,
    requested_board: str | None,
) -> tuple[str, str]:
    profile = await learning_repository.get_student_profile(db, user_id)
    if profile and profile.grade_code:
        grade = _validate_lkg_to_5_grade(profile.grade_code)
        board = _normalize_board(profile.board)
        if requested_grade and requested_grade.strip().lower() != grade:
            raise ConflictError("Requested class does not match your locked student profile.")
        if requested_board and _normalize_board(requested_board) != board:
            raise ConflictError("Requested board does not match your locked student profile.")
        return grade, board
    grade = _validate_lkg_to_5_grade(requested_grade or "class-03")
    board = _normalize_board(requested_board)
    return grade, board


async def _get_or_create_state(
    db: AsyncSession, user_id: UUID, grade_code: str, board: str
) -> ExplorersState:
    state = await explorers_repository.get_explorers_state(db, user_id, grade_code, board)
    if state is None:
        state = ExplorersState(
            user_id=user_id,
            grade_code=grade_code,
            board=board,
            story_progress={},
            completed_experiments=[],
            castle_placed=[],
            castle_colour=0,
            castle_garden=False,
            revision=1,
            updated_at=datetime.now(timezone.utc),
        )
        db.add(state)
        await db.commit()
        await db.refresh(state)
    return state


async def _activity_counts(
    db: AsyncSession, user_id: UUID
) -> tuple[int, int]:
    lessons_count = await learning_repository.get_completion_count(db, user_id)
    quiz_count = await explorers_repository.get_distinct_quiz_chapter_count(db, user_id)
    return lessons_count, quiz_count


def _earned_parts(
    lessons_count: int,
    quiz_count: int,
    experiments: list[str],
    story_completed: bool,
) -> int:
    total = (
        max(0, lessons_count)
        + max(0, quiz_count)
        + len(set(experiments))
        + (1 if story_completed else 0)
    )
    return min(CASTLE_PIECE_COUNT, total)


def _to_state_out(
    state: ExplorersState,
    *,
    lessons_count: int,
    quiz_count: int,
) -> ExplorersStateOut:
    story = StoryProgressData.model_validate(state.story_progress or {})
    experiments = list(dict.fromkeys(state.completed_experiments or []))
    placed = [
        int(slot)
        for slot in (state.castle_placed or [])
        if isinstance(slot, int) and 0 <= slot < CASTLE_PIECE_COUNT
    ]
    earned = _earned_parts(lessons_count, quiz_count, experiments, story.completed)
    return ExplorersStateOut(
        grade_code=state.grade_code,
        board=state.board,
        story_progress=story,
        completed_experiments=experiments,
        castle=CastleStateOut(
            earned_parts=earned,
            placed_parts=placed,
            colour=state.castle_colour,
            garden_unlocked=bool(state.castle_garden),
            revision=state.revision,
        ),
        completed_lessons_count=lessons_count,
        quiz_chapters_count=quiz_count,
        updated_at=state.updated_at or datetime.now(timezone.utc),
    )


async def get_state(
    db: AsyncSession,
    user_id: UUID,
    *,
    grade_code: str | None = None,
    board: str | None = None,
) -> ExplorersStateOut:
    """Return the student's LKG-5 story, experiment, and castle state."""
    grade, resolved_board = await _resolve_track(db, user_id, grade_code, board)
    state = await _get_or_create_state(db, user_id, grade, resolved_board)
    lessons_count, quiz_count = await _activity_counts(db, user_id)
    return _to_state_out(state, lessons_count=lessons_count, quiz_count=quiz_count)


async def update_story_progress(
    db: AsyncSession, user_id: UUID, payload: StoryProgressUpdate
) -> ExplorersStateOut:
    """Persist LKG-5 storybook page and completion progress with optimistic revision."""
    grade, board = await _resolve_track(db, user_id, payload.grade_code, payload.board)
    state = await _get_or_create_state(db, user_id, grade, board)
    if payload.revision is not None and payload.revision != state.revision:
        raise ConflictError("Story progress has changed on another session. Please refresh.")

    story = StoryProgressData.model_validate(state.story_progress or {})
    story.current_page = payload.current_page
    story.completed = story.completed or payload.completed
    if payload.large_text is not None:
        story.large_text = payload.large_text
    if payload.muted is not None:
        story.muted = payload.muted
    if payload.lesson_key:
        story.lesson_pages[payload.lesson_key] = payload.current_page

    state.story_progress = story.model_dump()
    state.revision += 1
    state.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(state)
    lessons_count, quiz_count = await _activity_counts(db, user_id)
    return _to_state_out(state, lessons_count=lessons_count, quiz_count=quiz_count)


async def complete_experiment(
    db: AsyncSession, user_id: UUID, payload: ExperimentCompleteRequest
) -> ExplorersStateOut:
    """Idempotently record completion of one of the 6 LKG-5 visual playground activities."""
    name = payload.experiment_name.strip()
    if name not in ALLOWED_EXPERIMENTS:
        raise DomainError(
            "Unknown visual playground experiment.",
            code="invalid_experiment",
            status_code=422,
        )
    grade, board = await _resolve_track(db, user_id, payload.grade_code, payload.board)
    state = await _get_or_create_state(db, user_id, grade, board)
    if payload.revision is not None and payload.revision != state.revision:
        raise ConflictError("Activity progress has changed on another session. Please refresh.")

    existing = list(dict.fromkeys(state.completed_experiments or []))
    if name not in existing:
        state.completed_experiments = [*existing, name]
        state.revision += 1
        state.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(state)

    lessons_count, quiz_count = await _activity_counts(db, user_id)
    return _to_state_out(state, lessons_count=lessons_count, quiz_count=quiz_count)


async def update_castle(
    db: AsyncSession, user_id: UUID, payload: CastlePlacementRequest
) -> ExplorersStateOut:
    """Validate castle part unlocks against server completions and persist placement/theme."""
    grade, board = await _resolve_track(db, user_id, payload.grade_code, payload.board)
    state = await _get_or_create_state(db, user_id, grade, board)
    if payload.revision != state.revision:
        raise ConflictError("Castle state is out of date. Refresh and try again.")

    lessons_count, quiz_count = await _activity_counts(db, user_id)
    story = StoryProgressData.model_validate(state.story_progress or {})
    experiments = list(dict.fromkeys(state.completed_experiments or []))
    earned = _earned_parts(lessons_count, quiz_count, experiments, story.completed)

    changed = False
    if payload.slot is not None:
        if payload.slot >= earned:
            raise DomainError(
                "Finish another lesson, quiz, story, or experiment to unlock this castle part.",
                code="castle_part_locked",
                status_code=422,
            )
        placed = list(state.castle_placed or [])
        if payload.slot not in placed:
            state.castle_placed = [*placed, payload.slot]
            changed = True

    if payload.colour is not None and payload.colour != state.castle_colour:
        state.castle_colour = payload.colour
        changed = True

    if payload.garden_unlocked is True and not state.castle_garden:
        if earned < 1:
            raise DomainError(
                "Earn your first castle part before unlocking the garden.",
                code="castle_garden_locked",
                status_code=422,
            )
        state.castle_garden = True
        changed = True

    if changed:
        state.revision += 1
        state.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(state)

    return _to_state_out(state, lessons_count=lessons_count, quiz_count=quiz_count)


def _select_relevant_excerpts(
    question: str, pages: list[tuple[str, int, str]]
) -> tuple[list[str], list[TutorCitation]]:
    keywords = {word for word in re.findall(r"[a-z0-9]{3,}", question.lower())}
    scored: list[tuple[int, str, int, str]] = []
    for doc_title, page_number, text in pages:
        cleaned = " ".join(text.split())
        if not cleaned:
            continue
        lowered = cleaned.lower()
        score = sum(1 for kw in keywords if kw in lowered)
        scored.append((score, doc_title, page_number, cleaned[:600]))
    scored.sort(key=lambda item: (-item[0], item[2]))
    top = scored[:3]
    excerpts = [item[3] for item in top]
    citations = [
        TutorCitation(document_title=item[1], page_number=item[2]) for item in top
    ]
    return excerpts, citations


async def ask_momo(db: AsyncSession, user_id: UUID, payload: TutorRequest) -> TutorResponse:
    """Answer an LKG-5 student's question grounded in published chapter pages and lesson text."""
    tutor_rate_limiter.check(user_id, scope="tutor")
    remaining = tutor_quota.consume(user_id, scope="tutor")
    question = sanitize_tutor_question(payload.question)

    grade, board = await _resolve_track(db, user_id, payload.class_code, None)

    if not is_safe_tutor_input(question):
        return TutorResponse(
            answer=safe_redirect_message(payload.chapter_title),
            mood="encouraging",
            citations=[],
            remaining_quota=remaining,
        )

    excerpts: list[str] = []
    citations: list[TutorCitation] = []
    if payload.chapter_id is not None:
        chapter_row = await learning_repository.get_published_chapter(db, payload.chapter_id)
        if chapter_row is not None:
            _, syllabus = chapter_row
            pages = await learning_repository.get_completed_document_pages(db, [syllabus.id])
            page_tuples = [
                (document.title, page.page_number, page.content)
                for page, document, _ in pages
            ]
            excerpts, citations = _select_relevant_excerpts(question, page_tuples)

    provider = get_llm_provider()
    answer = await provider.generate_tutor_reply(
        TutorGenerationRequest(
            question=question,
            grade_code=grade,
            board=board,
            subject_name=payload.subject_name,
            chapter_title=payload.chapter_title,
            lesson_text=payload.lesson_text or "",
            context_excerpts=excerpts,
        )
    )
    return TutorResponse(
        answer=answer,
        mood="speaking",
        citations=citations,
        remaining_quota=remaining,
    )
