"""ASGI middleware that establishes and propagates request correlation IDs."""

import re
from uuid import uuid4

import structlog
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.logging import correlation_id_context


_CORRELATION_ID_PATTERN = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")


class CorrelationIdMiddleware:
	"""Set a validated or generated correlation ID for each HTTP request."""

	def __init__(self, app: ASGIApp) -> None:
		self.app = app

	async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
		if scope["type"] != "http":
			await self.app(scope, receive, send)
			return

		headers = dict(scope.get("headers", []))
		supplied_id = headers.get(b"x-request-id", headers.get(b"x-correlation-id", b""))
		supplied_id = supplied_id.decode("ascii", errors="ignore")
		correlation_id = (
			supplied_id if _CORRELATION_ID_PATTERN.fullmatch(supplied_id) else str(uuid4())
		)
		token = correlation_id_context.set(correlation_id)
		structlog_tokens = structlog.contextvars.bind_contextvars(
			request_id=correlation_id, correlation_id=correlation_id
		)
		scope.setdefault("state", {})["request_id"] = correlation_id

		async def send_with_correlation(message: Message) -> None:
			if message["type"] == "http.response.start":
				response_headers = list(message.get("headers", []))
				response_headers.append((b"x-request-id", correlation_id.encode("ascii")))
				response_headers.append((b"x-correlation-id", correlation_id.encode("ascii")))
				message = {**message, "headers": response_headers}
			await send(message)

		try:
			await self.app(scope, receive, send_with_correlation)
		finally:
			structlog.contextvars.reset_contextvars(**structlog_tokens)
			correlation_id_context.reset(token)
