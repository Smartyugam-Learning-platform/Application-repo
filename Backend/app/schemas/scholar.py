"""Request and response schemas for the Class 9 student pages."""

from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CatalogTopic(BaseModel):
    key: str
    title: str
    number: str | None = None
    page: int | None = None


class CatalogChapter(BaseModel):
    key: str
    title: str
    number: int | None = None
    section: str | None = None
    branch: str | None = None
    theme: str | None = None
    page_start: int | None = None
    page_end: int | None = None
    topics: list[CatalogTopic] = Field(default_factory=list)
    question_count: int = 0
    completed: bool = False
    last_page: int | None = None


class CatalogSubject(BaseModel):
    key: str
    name: str
    chapters: list[CatalogChapter] = Field(default_factory=list)


class CatalogOut(BaseModel):
    class_code: str
    board: str
    title: str
    subjects: list[CatalogSubject] = Field(default_factory=list)


class LessonBlockPage(BaseModel):
    page: int
    blocks: list[dict[str, Any]]


class LessonOut(BaseModel):
    chapter: CatalogChapter
    subject: str
    previous_key: str | None = None
    next_key: str | None = None
    pages: list[LessonBlockPage]


class StateOut(BaseModel):
    streak_days: int
    last_chapter_key: str | None
    reading: dict[str, int]
    pages_read: dict[str, int] = Field(default_factory=dict)
    completed_chapters: int
    total_chapters: int
    goals_done: int
    goals_total: int
    tutor_remaining: int
    labs: dict[str, list[int]] = Field(default_factory=dict)


class LabUpdate(BaseModel):
    done: list[int] = Field(min_length=1, max_length=3)


class StateUpdate(BaseModel):
    chapter_key: str = Field(max_length=40)
    page: int = Field(ge=1, le=2000)


class NoteUpdate(BaseModel):
    content: str = Field(max_length=20000)


class CompletionUpdate(BaseModel):
    completed: bool = True


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    lesson_key: str
    content: str
    updated_at: datetime | None = None


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    subject: str | None = Field(default=None, max_length=120)
    due_date: date
    high_priority: bool = False
    is_exam: bool = False


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    subject: str | None = Field(default=None, max_length=120)
    due_date: date | None = None
    high_priority: bool | None = None
    is_exam: bool | None = None
    done: bool | None = None


class TaskOut(BaseModel):
    id: UUID
    title: str
    subject: str | None
    due_date: date
    high_priority: bool
    is_exam: bool
    done: bool


class TutorTurn(BaseModel):
    role: Literal["student", "tutor"]
    text: str = Field(min_length=1, max_length=4000)


class TutorAsk(BaseModel):
    question: str = Field(min_length=1, max_length=400)
    chapter_key: str | None = Field(default=None, max_length=40)
    history: list[TutorTurn] = Field(default_factory=list, max_length=6)


class TutorCitation(BaseModel):
    chapter_key: str
    chapter_title: str
    subject: str
    page: int
    excerpt: str


class TutorAnswer(BaseModel):
    answer: str
    citations: list[TutorCitation]
    source: Literal["textbook", "model", "redirect"]
    remaining: int


class ExamCreate(BaseModel):
    mode: Literal["practice", "mock"]
    subject_key: str = Field(max_length=40)
    chapter_keys: list[str] = Field(default_factory=list, max_length=60)
    question_count: int = Field(default=10, ge=1, le=50)
    include_written: bool = False


class ExamAnswers(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)
    flagged: list[int] = Field(default_factory=list, max_length=60)


class ExamSummary(BaseModel):
    id: UUID
    kind: str
    title: str
    subject_name: str | None
    status: str
    score: int | None
    total: int
    question_count: int
    started_at: datetime
    deadline: datetime | None
    submitted_at: datetime | None


class ExamOut(ExamSummary):
    server_time: datetime
    questions: list[dict[str, Any]]
    answers: dict[str, Any]
    flagged: list[int]
    results: list[dict[str, Any]] | None = None


class AnswerCheck(BaseModel):
    index: int = Field(ge=0, le=60)
    answer: Any = None


class WeakTopic(BaseModel):
    chapter_key: str
    chapter_title: str
    subject: str
    correct: int
    total: int


class AnalyticsOut(BaseModel):
    completed_chapters: int
    total_chapters: int
    tests_taken: int
    average_percent: int | None
    streak_days: int
    subjects: list[dict[str, Any]]
    weak_topics: list[WeakTopic]
    history: list[ExamSummary]
