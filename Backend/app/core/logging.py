"""Structured logging setup and request correlation context."""

import contextvars
import logging

import structlog


correlation_id_context: contextvars.ContextVar[str] = contextvars.ContextVar(
	"correlation_id", default="-"
)


class CorrelationIdFilter(logging.Filter):
	"""Attach the active request correlation ID to each log record."""

	def filter(self, record: logging.LogRecord) -> bool:
		record.correlation_id = correlation_id_context.get()
		return True


def configure_logging(level: str = "INFO") -> None:
	"""Configure structlog JSON logging with request correlation context."""
	logging.basicConfig(level=level.upper(), format="%(message)s")
	structlog.configure(
		processors=[
			structlog.contextvars.merge_contextvars,
			structlog.processors.add_log_level,
			structlog.processors.TimeStamper(fmt="iso", utc=True),
			structlog.processors.StackInfoRenderer(),
			structlog.processors.format_exc_info,
			structlog.processors.JSONRenderer(),
		],
		wrapper_class=structlog.make_filtering_bound_logger(getattr(logging, level.upper(), logging.INFO)),
		logger_factory=structlog.stdlib.LoggerFactory(),
		cache_logger_on_first_use=True,
	)
