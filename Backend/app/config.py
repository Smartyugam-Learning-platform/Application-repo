"""Environment-backed application configuration for database and external services."""

from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
	"""Application settings loaded from environment variables and an optional .env file."""

	model_config = SettingsConfigDict(
		env_file=Path(__file__).resolve().parents[1] / ".env",
		extra="ignore",
	)

	database_url: str | None = None
	database_url_direct: str | None = None
	allowed_origins: str = ""

	firebase_credentials_json: str | None = None
	firebase_project_id: str | None = None

	r2_account_id: str | None = None
	r2_access_key_id: str | None = None
	r2_secret_access_key: str | None = None
	r2_bucket: str | None = None

	cloudinary_cloud_name: str | None = None
	cloudinary_api_key: str | None = None
	cloudinary_api_secret: str | None = None
	cloudinary_url: str | None = None
	cloudinary_folder: str = "smartyugam-pdfs"
	max_upload_mb: int = 10
	max_pdf_pages: int = 500

	llm_provider: str = "mock"
	llm_base_url: str | None = None
	llm_model: str | None = None
	llm_api_key: str | None = None

	# Class 9 tutor. Groq allows a limited number of questions a day for each model, so the
	# next model in the list takes over when one is used up.
	groq_api_key: str | None = None
	groq_models: str = "openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b"
	rag_api_url: str | None = None
	rag_api_key: str | None = None

	embedding_provider: str = "mock"
	embedding_base_url: str | None = None
	embedding_model: str | None = None
	embedding_api_key: str | None = None
	embedding_dimensions: int = 1536

	@field_validator("database_url", "database_url_direct")
	@classmethod
	def normalize_database_url(cls, value: str | None) -> str | None:
		"""Select asyncpg, map sslmode to ssl, and remove libpq-only channel binding."""
		if value and value.startswith("postgres://"):
			value = value.replace("postgres://", "postgresql+asyncpg://", 1)
		elif value and value.startswith("postgresql://"):
			value = value.replace("postgresql://", "postgresql+asyncpg://", 1)
		if value and value.startswith("postgresql+asyncpg://"):
			parts = urlsplit(value)
			params = parse_qsl(parts.query, keep_blank_values=True)
			has_ssl = any(key.lower() == "ssl" for key, _ in params)
			query = []
			for key, item in params:
				lower_key = key.lower()
				if lower_key == "channel_binding":
					continue
				if lower_key == "sslmode":
					if not has_ssl:
						query.append(("ssl", item))
						has_ssl = True
					continue
				query.append((key, item))
			return urlunsplit(parts._replace(query=urlencode(query)))
		return value

	@property
	def allowed_origins_list(self) -> list[str]:
		"""Return comma-separated allowed origins as a normalized list."""
		return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

	@property
	def groq_model_list(self) -> list[str]:
		"""Return the tutor's models in the order they are tried."""
		return [model.strip() for model in self.groq_models.split(",") if model.strip()]

	@property
	def r2_endpoint_url(self) -> str | None:
		"""Return the Cloudflare account-specific S3 endpoint when configured."""
		if not self.r2_account_id:
			return None
		return f"https://{self.r2_account_id}.r2.cloudflarestorage.com"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
	"""Return the process-wide settings instance."""
	return Settings()
