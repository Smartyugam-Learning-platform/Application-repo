"""Standard API error envelope schema."""

from pydantic import BaseModel


class APIErrorDetail(BaseModel):
	code: str
	message: str
	request_id: str | None = None


class APIError(BaseModel):
	error: APIErrorDetail