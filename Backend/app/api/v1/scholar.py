"""Class 9 student routes: lessons, notes, planner, tutor, and tests."""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.scholar import (
    AnalyticsOut,
    AnswerCheck,
    CatalogOut,
    CompletionUpdate,
    ExamAnswers,
    ExamCreate,
    ExamOut,
    ExamSummary,
    LabUpdate,
    LessonOut,
    NoteOut,
    NoteUpdate,
    StateOut,
    StateUpdate,
    TaskCreate,
    TaskOut,
    TaskUpdate,
    TutorAnswer,
    TutorAsk,
)
from app.services import exam_service, scholar_service, scholar_tutor

router = APIRouter(prefix="/learning/scholar", tags=["class 9"])


@router.get("/catalog", response_model=CatalogOut)
async def get_catalog(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> CatalogOut:
    return await scholar_service.get_catalog(db, user)


@router.get("/chapters/{chapter_key}", response_model=LessonOut)
async def get_lesson(
    chapter_key: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> LessonOut:
    return await scholar_service.get_lesson(db, user, chapter_key)


@router.put("/chapters/{chapter_key}/completion", response_model=CompletionUpdate)
async def set_completion(
    chapter_key: str,
    payload: CompletionUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CompletionUpdate:
    done = await scholar_service.set_completed(db, user, chapter_key, payload.completed)
    return CompletionUpdate(completed=done)


@router.get("/state", response_model=StateOut)
async def get_state(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> StateOut:
    return await scholar_service.get_state(db, user)


@router.put("/labs/{lab_id}", status_code=status.HTTP_204_NO_CONTENT)
async def save_lab(
    lab_id: str,
    payload: LabUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await scholar_service.save_lab(db, user, lab_id, payload.done)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/state", status_code=status.HTTP_204_NO_CONTENT)
async def save_state(
    payload: StateUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await scholar_service.save_position(db, user, payload.chapter_key, payload.page)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/notes", response_model=list[NoteOut])
async def list_notes(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[NoteOut]:
    return await scholar_service.list_notes(db, user)


@router.get("/notes/{lesson_key}", response_model=NoteOut)
async def get_note(
    lesson_key: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> NoteOut:
    return await scholar_service.get_note(db, user, lesson_key)


@router.put("/notes/{lesson_key}", response_model=NoteOut)
async def save_note(
    lesson_key: str,
    payload: NoteUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NoteOut:
    return await scholar_service.save_note(db, user, lesson_key, payload.content)


@router.get("/tasks", response_model=list[TaskOut])
async def list_tasks(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[TaskOut]:
    return await scholar_service.list_tasks(db, user)


@router.post("/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskOut:
    return await scholar_service.create_task(db, user, payload)


@router.patch("/tasks/{task_id}", response_model=TaskOut)
async def update_task(
    task_id: UUID,
    payload: TaskUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskOut:
    return await scholar_service.update_task(db, user, task_id, payload)


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    task_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> Response:
    await scholar_service.delete_task(db, user, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/tutor", response_model=TutorAnswer)
async def ask_tutor(
    payload: TutorAsk, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> TutorAnswer:
    return await scholar_tutor.ask(db, user, payload)


@router.get("/exams", response_model=list[ExamSummary])
async def list_exams(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ExamSummary]:
    return await exam_service.list_exams(db, user)


@router.post("/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
async def create_exam(
    payload: ExamCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ExamOut:
    return await exam_service.create_exam(db, user, payload)


@router.get("/exams/active", response_model=ExamOut | None)
async def get_active_exam(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ExamOut | None:
    return await exam_service.get_active(db, user)


@router.get("/exams/{exam_id}", response_model=ExamOut)
async def get_exam(
    exam_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ExamOut:
    return await exam_service.get_exam(db, user, exam_id)


@router.put("/exams/{exam_id}/answers", response_model=ExamOut)
async def save_answers(
    exam_id: UUID,
    payload: ExamAnswers,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExamOut:
    return await exam_service.save_answers(db, user, exam_id, payload)


@router.post("/exams/{exam_id}/check")
async def check_answer(
    exam_id: UUID,
    payload: AnswerCheck,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await exam_service.check_answer(db, user, exam_id, payload.index, payload.answer)


@router.post("/exams/{exam_id}/submit", response_model=ExamOut)
async def submit_exam(
    exam_id: UUID,
    payload: ExamAnswers | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExamOut:
    return await exam_service.submit_exam(db, user, exam_id, payload)


@router.get("/analytics", response_model=AnalyticsOut)
async def get_analytics(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    return await exam_service.get_analytics(db, user)
