"""Syllabus and curriculum CRUD with published visibility rules."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.chapter import Chapter
from app.models.subject import Subject
from app.models.syllabus import Syllabus
from app.schemas.syllabus import SyllabusCreate, SyllabusUpdate


def _with_curriculum(statement):
	return statement.options(
		selectinload(Syllabus.subjects)
		.selectinload(Subject.chapters)
		.selectinload(Chapter.topics)
	)


def _replace_curriculum(syllabus: Syllabus, subjects: list[dict[str, object]]) -> None:
	syllabus.subjects = [
		Subject(
			name=str(subject["name"]),
			position=int(subject.get("position", 0)),
			chapters=[
				Chapter(
					title=str(chapter["title"]),
					position=int(chapter.get("position", 0)),
					topics=[
						{"title": str(topic["title"]), "position": int(topic.get("position", 0))}
						for topic in chapter.get("topics", [])
					],
				)
				for chapter in subject.get("chapters", [])
			],
		)
		for subject in subjects
	]


async def list_syllabi(db: AsyncSession, *, published_only: bool) -> list[Syllabus]:
	"""List syllabi visible under the current user's publication scope."""
	statement = select(Syllabus).order_by(Syllabus.created_at.desc())
	if published_only:
		statement = statement.where(Syllabus.published.is_(True))
	result = await db.execute(_with_curriculum(statement))
	return list(result.scalars().unique().all())


async def get_syllabus(db: AsyncSession, syllabus_id: UUID, *, published_only: bool) -> Syllabus:
	"""Fetch one syllabus if it is visible in the caller's publication scope."""
	statement = select(Syllabus).where(Syllabus.id == syllabus_id)
	if published_only:
		statement = statement.where(Syllabus.published.is_(True))
	result = await db.execute(_with_curriculum(statement))
	syllabus = result.scalar_one_or_none()
	if syllabus is None:
		raise NotFoundError("Syllabus not found.")
	return syllabus


async def create_syllabus(db: AsyncSession, owner_id: UUID, payload: SyllabusCreate) -> Syllabus:
	"""Create a syllabus and its nested curriculum."""
	data = payload.model_dump()
	subjects = data.pop("subjects")
	syllabus = Syllabus(owner_id=owner_id, **data)
	_replace_curriculum(syllabus, subjects)
	db.add(syllabus)
	await db.commit()
	return await get_syllabus(db, syllabus.id, published_only=False)


async def update_syllabus(
	db: AsyncSession, syllabus_id: UUID, payload: SyllabusUpdate
) -> Syllabus:
	"""Update syllabus fields and optionally replace its curriculum."""
	syllabus = await get_syllabus(db, syllabus_id, published_only=False)
	data = payload.model_dump(exclude_unset=True)
	subjects = data.pop("subjects", None)
	for key, value in data.items():
		setattr(syllabus, key, value)
	if subjects is not None:
		_replace_curriculum(syllabus, subjects)
	await db.commit()
	return await get_syllabus(db, syllabus_id, published_only=False)


async def delete_syllabus(db: AsyncSession, syllabus_id: UUID) -> None:
	"""Delete a syllabus by primary key."""
	syllabus = await get_syllabus(db, syllabus_id, published_only=False)
	await db.delete(syllabus)
	await db.commit()
