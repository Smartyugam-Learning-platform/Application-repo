"""Create, update, and output schemas for syllabus curriculum hierarchy."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TopicCreate(BaseModel):
	title: str = Field(min_length=1, max_length=255)
	position: int = Field(default=0, ge=0)


class TopicUpdate(BaseModel):
	title: str | None = Field(default=None, min_length=1, max_length=255)
	position: int | None = Field(default=None, ge=0)


class TopicOut(TopicCreate):
	model_config = ConfigDict(from_attributes=True)
	id: UUID


class ChapterCreate(BaseModel):
	title: str = Field(min_length=1, max_length=255)
	position: int = Field(default=0, ge=0)
	topics: list[TopicCreate] = Field(default_factory=list)


class ChapterUpdate(BaseModel):
	title: str | None = Field(default=None, min_length=1, max_length=255)
	position: int | None = Field(default=None, ge=0)
	topics: list[TopicCreate] | None = None


class ChapterOut(ChapterCreate):
	model_config = ConfigDict(from_attributes=True)
	id: UUID
	topics: list[TopicOut] = Field(default_factory=list)


class SubjectCreate(BaseModel):
	name: str = Field(min_length=1, max_length=255)
	position: int = Field(default=0, ge=0)
	chapters: list[ChapterCreate] = Field(default_factory=list)


class SubjectUpdate(BaseModel):
	name: str | None = Field(default=None, min_length=1, max_length=255)
	position: int | None = Field(default=None, ge=0)
	chapters: list[ChapterCreate] | None = None


class SubjectOut(SubjectCreate):
	model_config = ConfigDict(from_attributes=True)
	id: UUID
	chapters: list[ChapterOut] = Field(default_factory=list)


class SyllabusCreate(BaseModel):
	title: str = Field(min_length=1, max_length=255)
	course_code: str | None = Field(default=None, max_length=100)
	class_code: str | None = Field(default=None, max_length=20)
	board: str | None = Field(default=None, max_length=100)
	published: bool = False
	subjects: list[SubjectCreate] = Field(default_factory=list)


class SyllabusUpdate(BaseModel):
	title: str | None = Field(default=None, min_length=1, max_length=255)
	course_code: str | None = Field(default=None, max_length=100)
	class_code: str | None = Field(default=None, max_length=20)
	board: str | None = Field(default=None, max_length=100)
	published: bool | None = None
	subjects: list[SubjectCreate] | None = None


class SyllabusOut(SyllabusCreate):
	model_config = ConfigDict(from_attributes=True)
	id: UUID
	owner_id: UUID
	subjects: list[SubjectOut] = Field(default_factory=list)
