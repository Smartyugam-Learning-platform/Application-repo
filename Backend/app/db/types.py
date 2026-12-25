"""Custom SQLAlchemy database types used by PostgreSQL models."""

from typing import Any

from sqlalchemy.types import UserDefinedType


class VectorType(UserDefinedType[list[float]]):
	"""PostgreSQL pgvector type with text-based async driver bind/result conversion."""

	cache_ok = True

	def __init__(self, dimensions: int = 1536) -> None:
		if dimensions < 1:
			raise ValueError("Vector dimensions must be positive.")
		self.dimensions = dimensions

	def get_col_spec(self, **kw: Any) -> str:
		"""Render the PostgreSQL vector column declaration."""
		return f"VECTOR({self.dimensions})"

	def bind_processor(self, dialect: Any) -> Any:
		"""Serialize a vector sequence into pgvector's text input format."""
		def process(value: list[float] | None) -> str | None:
			if value is None:
				return None
			if len(value) != self.dimensions:
				raise ValueError(f"Expected {self.dimensions} vector values, got {len(value)}.")
			return "[" + ",".join(str(float(item)) for item in value) + "]"

		return process

	def result_processor(self, dialect: Any, coltype: Any) -> Any:
		"""Deserialize pgvector's text output into Python floats."""
		def process(value: str | list[float] | None) -> list[float] | None:
			if value is None:
				return None
			if isinstance(value, list):
				return [float(item) for item in value]
			return [float(item) for item in value.strip("[]").split(",") if item]

		return process
