"""Sanitized domain exceptions and FastAPI exception handlers."""

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class DomainError(Exception):
	"""Base for expected application errors with safe client-facing text."""

	def __init__(self, message: str, *, code: str = "domain_error", status_code: int = 400) -> None:
		super().__init__(message)
		self.message = message
		self.code = code
		self.status_code = status_code


class NotFoundError(DomainError):
	"""Requested resource was not found."""

	def __init__(self, message: str = "Resource not found.") -> None:
		super().__init__(message, code="not_found", status_code=status.HTTP_404_NOT_FOUND)


class ForbiddenError(DomainError):
	"""Authenticated user lacks permission for an operation."""

	def __init__(self, message: str = "You do not have permission to perform this action.") -> None:
		super().__init__(message, code="forbidden", status_code=status.HTTP_403_FORBIDDEN)


class UnauthorizedError(DomainError):
	"""Authentication credentials are missing or invalid."""

	def __init__(self, message: str = "Authentication is required.") -> None:
		super().__init__(message, code="unauthorized", status_code=status.HTTP_401_UNAUTHORIZED)


class ConflictError(DomainError):
	"""Requested change conflicts with existing state."""

	def __init__(self, message: str = "The request conflicts with existing data.") -> None:
		super().__init__(message, code="conflict", status_code=status.HTTP_409_CONFLICT)


def _envelope(request: Request, code: str, message: str) -> dict[str, object]:
	return {
		"error": {
			"code": code,
			"message": message,
			"request_id": getattr(request.state, "request_id", None),
		}
	}


async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
	"""Serialize expected errors without exposing internal exception details."""
	return JSONResponse(
		status_code=exc.status_code,
		content=_envelope(request, exc.code, exc.message),
	)


async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
	"""Serialize framework HTTP errors through the standard safe envelope."""
	allowed = {400, 401, 403, 404, 409, 413, 422, 429}
	message = str(exc.detail) if isinstance(exc.detail, str) else "Request could not be completed."
	if exc.status_code not in allowed:
		message = "Request could not be completed."
	code = {401: "unauthorized", 403: "forbidden", 404: "not_found"}.get(
		exc.status_code, "http_error"
	)
	return JSONResponse(status_code=exc.status_code, content=_envelope(request, code, message))


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
	"""Return a generic validation message, omitting submitted values and internals."""
	return JSONResponse(
		status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
		content=_envelope(request, "validation_error", "Request validation failed."),
	)


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
	"""Return a generic server error without serializing the underlying exception."""
	return JSONResponse(
		status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
		content=_envelope(request, "internal_error", "An unexpected error occurred."),
	)


def register_exception_handlers(app: FastAPI) -> None:
	"""Register sanitized exception handlers on a FastAPI application."""
	app.add_exception_handler(DomainError, domain_error_handler)
	app.add_exception_handler(StarletteHTTPException, http_error_handler)
	app.add_exception_handler(RequestValidationError, validation_error_handler)
	app.add_exception_handler(Exception, unhandled_error_handler)
