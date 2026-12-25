"""Document upload and output schemas."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class DocumentStatus(StrEnum):
	PENDING = "pending"
	PROCESSING = "processing"
	COMPLETED = "completed"
	FAILED = "failed"


class DocumentOut(BaseModel):
	model_config = ConfigDict(from_attributes=True)

	id: UUID
	syllabus_id: UUID
	uploaded_by: UUID | None
	title: str
	original_filename: str
	content_type: str
	status: DocumentStatus
	created_at: datetime


class UploadResponse(BaseModel):
	document: DocumentOut
	job_id: UUID
