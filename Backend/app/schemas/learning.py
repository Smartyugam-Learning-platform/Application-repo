"""Non-AI student profile, catalog, progress, quiz, and reward schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.syllabus import SyllabusOut


class StudentProfileUpdate(BaseModel):
    grade_code: str | None = Field(default=None, min_length=1, max_length=20)
    board: str | None = Field(default=None, max_length=100)
    language: str | None = Field(default=None, max_length=32)
    nickname: str | None = Field(default=None, max_length=80)
    school: str | None = Field(default=None, max_length=120)


class StudentProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    grade_code: str | None
    board: str | None
    language: str | None
    nickname: str | None = None
    school: str | None = None
    updated_at: datetime


class LearningPageOut(BaseModel):
    syllabus_id: UUID
    document_id: UUID
    document_title: str
    page_number: int
    text: str
    section_title: str | None = None


class ClassCatalogOut(BaseModel):
    class_code: str
    syllabi: list[SyllabusOut]
    document_pages: list[LearningPageOut] = Field(default_factory=list)


class ChapterContentOut(BaseModel):
    chapter_id: UUID
    title: str
    syllabus_id: UUID
    pages: list[LearningPageOut] = Field(default_factory=list)


class ProgressUpdate(BaseModel):
    chapter_id: UUID
    topic_id: UUID | None = None
    completed: bool = True


class ProgressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID | None = None
    chapter_id: UUID
    topic_id: UUID | None
    completed_at: datetime | None = None
    completed: bool = True


class QuizAttemptCreate(BaseModel):
    chapter_id: UUID
    topic_id: UUID | None = None
    score: int = Field(ge=0)
    total: int = Field(ge=0)
    answers: dict[str, object] = Field(default_factory=dict)
    idempotency_key: str | None = Field(default=None, min_length=1, max_length=128)


class QuizAttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    chapter_id: UUID
    topic_id: UUID | None
    score: int
    total: int
    answers: dict[str, object]
    created_at: datetime


class RewardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    reward_key: str
    unlocked_at: datetime
