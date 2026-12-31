"""Factory selecting the configured LLM provider from application settings."""

from app.ai.llm.base import LLMProvider
from app.ai.llm.providers.hosted import HostedLLMProvider
from app.ai.llm.providers.mock import MockLLMProvider
from app.ai.llm.providers.ollama import OllamaLLMProvider
from app.config import Settings, get_settings


def get_llm_provider(settings: Settings | None = None) -> LLMProvider:
    """Return the configured LLM provider, defaulting safely to MockLLMProvider."""
    cfg = settings or get_settings()
    provider = (cfg.llm_provider or "mock").strip().lower()
    if provider == "hosted" and cfg.llm_base_url and cfg.llm_model and cfg.llm_api_key:
        return HostedLLMProvider(cfg.llm_base_url, cfg.llm_model, cfg.llm_api_key)
    if provider == "ollama" and cfg.llm_base_url and cfg.llm_model:
        return OllamaLLMProvider(cfg.llm_base_url, cfg.llm_model)
    return MockLLMProvider()
