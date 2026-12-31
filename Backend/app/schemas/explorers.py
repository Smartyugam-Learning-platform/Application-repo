"""Schemas for Little Explorers (LKG-Class 5) story, experiments, castle, and Momo tutor."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

LKG_TO_5_CODES: tuple[str, ...] = (
    "lkg",
    "ukg",
    "class-01",
    "class-02",
    "class-03",
    "class-04",
    "class-05",
)

ALLOWED_EXPERIMENTS: tuple[str, ...] = (
    "Plant growth",
    "Planet orbit",
    "Water cycle",
    "Counting seeds",
    "Shape matching",
    "Alphabet sounds",
)

CASTLE_PIECE_COUNT = 8


class StoryProgressData(BaseModel):
    current_page: int = Field(default=0, ge=0, le=5)
    completed: bool = False
    large_text: bool = False
    muted: bool = False
    lesson_pages: dict[str, int] = Field(default_factory=dict)


class StoryProgressUpdate(BaseModel):
    grade_code: str | None = Field(default=None, max_length=20)
    board: str | None = Field(default=None, max_length=100)
    current_page: int = Field(ge=0, le=5)
    completed: bool = False
    large_text: bool | None = None
    muted: bool | None = None
    lesson_key: str | None = Field(default=None, max_length=64)
    revision: int | None = Field(default=None, ge=1)


class ExperimentCompleteRequest(BaseModel):
    grade_code: str | None = Field(default=None, max_length=20)
    board: str | None = Field(default=None, max_length=100)
    experiment_name: str = Field(min_length=1, max_length=80)
    revision: int | None = Field(default=None, ge=1)


class CastlePlacementRequest(BaseModel):
    grade_code: str | None = Field(default=None, max_length=20)
    board: str | None = Field(default=None, max_length=100)
    slot: int | None = Field(default=None, ge=0, le=CASTLE_PIECE_COUNT - 1)
    colour: int | None = Field(default=None, ge=0, le=2)
    garden_unlocked: bool | None = None
    revision: int = Field(ge=1)


class CastleStateOut(BaseModel):
    earned_parts: int
    placed_parts: list[int]
    colour: int
    garden_unlocked: bool
    revision: int


class ExplorersStateOut(BaseModel):
    grade_code: str
    board: str
    story_progress: StoryProgressData
    completed_experiments: list[str]
    castle: CastleStateOut
    completed_lessons_count: int
    quiz_chapters_count: int
    updated_at: datetime


class TutorCitation(BaseModel):
    document_title: str
    page_number: int


class TutorRequest(BaseModel):
    question: str = Field(min_length=1, max_length=400)
    class_code: str | None = Field(default=None, max_length=20)
    subject_name: str = Field(default="Science", max_length=120)
    chapter_id: UUID | None = None
    chapter_title: str = Field(default="Current lesson", max_length=255)
    lesson_text: str | None = Field(default=None, max_length=4000)


class TutorResponse(BaseModel):
    answer: str
    mood: str = "speaking"
    citations: list[TutorCitation] = Field(default_factory=list)
    remaining_quota: int
