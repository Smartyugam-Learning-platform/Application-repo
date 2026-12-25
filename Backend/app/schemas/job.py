"""Ingestion job output schema."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class IngestionJobOut(BaseModel):
	model_config = ConfigDict(from_attributes=True, populate_by_name=True)

	id: UUID
	document_id: UUID
	status: str
	attempts: int = Field(validation_alias="attempt_count")
	error: str | None = Field(default=None, validation_alias="last_error")
