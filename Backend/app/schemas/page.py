"""Extracted page output schema."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PageOut(BaseModel):
	model_config = ConfigDict(from_attributes=True, populate_by_name=True)

	id: UUID
	page_number: int
	text: str = Field(validation_alias="content")
	section_title: str | None = None
