"""Outside AI services for the Class 9 tutor: the team's RAG API and, when a key is set, Groq.

Only the question and textbook text are sent. Names, emails, and ids never leave the server.
"""

import asyncio
import json
import logging
import re
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from time import monotonic
from typing import Any
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from app.config import get_settings

logger = logging.getLogger(__name__)

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
RAG_TIMEOUT = 60  # the notebook is slow when it runs without a GPU
GROQ_TIMEOUT = 25
RAG_REST_SECONDS = 30
MODEL_REST_SECONDS = 60
_RAG_GAVE_UP = re.compile(
    r"context exceeded the model|no relevant textbook information"
    r"|\b(insufficient|not enough|not sufficient|no) (information|context|details)\b|context[^.]{0,40}\binsufficient"
    r"|\b(context|passages?|textbook|text)\b[^.]{0,60}\bdo(es)?(n't| not) (\w+ )?"
    r"(provide|contain|mention|include|have|give|explain|specify|cover|define)",
    re.I,
)
_THREADS = ThreadPoolExecutor(max_workers=8, thread_name_prefix="tutor-ai")

# A service that just failed is left alone until this time, so students do not wait for it.
_resting: dict[str, float] = {}


@dataclass(frozen=True)
class RagReply:
    """An answer from the RAG API and the textbook pages it used."""

    answer: str
    sources: list[dict[str, Any]]


def _post(url: str, body: dict[str, Any], headers: dict[str, str], timeout: int) -> Any:
    request = Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        # Both services sit behind filters that refuse Python's default client name.
        headers={"Content-Type": "application/json", "User-Agent": "chat-backend/1.0", **headers},
        method="POST",
    )
    with urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


async def _call(url: str, body: dict[str, Any], headers: dict[str, str], timeout: int) -> Any:
    """Wait for a service on threads of its own, so a slow one never holds up the rest of the website."""
    return await asyncio.get_running_loop().run_in_executor(_THREADS, _post, url, body, headers, timeout)


def available(name: str) -> bool:
    """Return whether a service is not being left alone after a failure."""
    return _resting.get(name, 0.0) <= monotonic()


def pause(name: str, seconds: float) -> None:
    """Leave a service, or one thing it does badly, alone for a while."""
    _resting[name] = monotonic() + seconds


def _rest(name: str, error: Exception, seconds: float) -> None:
    if isinstance(error, HTTPError) and error.code == 429:
        try:
            seconds = min(3600.0, max(1.0, float(error.headers.get("retry-after") or seconds)))
        except ValueError:
            pass
    pause(name, seconds)
    reason = f"HTTP {error.code}" if isinstance(error, HTTPError) else type(error).__name__
    if name == "rag" and reason in {"HTTP 401", "HTTP 403"}:
        reason += ", check RAG_API_KEY"
    logger.warning("Tutor AI %s failed (%s). It is tried again after %.0f s.", name, reason, seconds)


def groq_ready() -> bool:
    """Return whether a Groq key is configured."""
    return bool(get_settings().groq_api_key)


async def ask_rag(question: str, language: str = "English") -> RagReply | None:
    """Ask the team's RAG API, or return nothing when it is off, offline, or unsure."""
    settings = get_settings()
    url = (settings.rag_api_url or "").strip().rstrip("/")
    if not url or not available("rag"):
        return None
    parts = urlsplit(url)
    if parts.scheme != "https" and parts.hostname not in {"localhost", "127.0.0.1"}:
        logger.warning("RAG_API_URL must start with https://")
        return None
    try:
        data = await _call(
            f"{url}/ask",
            {"question": question, "language": language},
            {
                "ngrok-skip-browser-warning": "1",
                **({"X-API-Key": settings.rag_api_key} if settings.rag_api_key else {}),
            },
            RAG_TIMEOUT,
        )
        answer = str(data["answer"] or "").strip()
        sources = [item for item in data.get("sources") or [] if isinstance(item, dict)]
    except Exception as error:
        _rest("rag", error, RAG_REST_SECONDS)
        return None
    if len(answer) < 20 or _RAG_GAVE_UP.search(answer[:200]):
        return None
    return RagReply(answer, sources)


async def ask_groq(
    messages: Sequence[dict[str, str]], *, models: Sequence[str] | None = None, max_tokens: int = 1400
) -> str | None:
    """Return the first answer from the configured models, or nothing when all are busy."""
    settings = get_settings()
    if not settings.groq_api_key:
        return None
    for model in models or settings.groq_model_list:
        if not available(model):
            continue
        body: dict[str, Any] = {
            "model": model,
            "messages": list(messages),
            "temperature": 0.3,
            "max_completion_tokens": max_tokens,
        }
        if "gpt-oss" in model:
            body["reasoning_effort"] = "low"
        elif "qwen3" in model:
            body["reasoning_effort"] = "none"
        try:
            data = await _call(GROQ_URL, body, {"Authorization": f"Bearer {settings.groq_api_key}"}, GROQ_TIMEOUT)
            reply = str(data["choices"][0]["message"]["content"] or "")
        except Exception as error:
            _rest(model, error, MODEL_REST_SECONDS)
            continue
        reply = re.sub(r"(?s)<think>.*?</think>", "", reply).strip()
        if reply:
            return reply
    return None


def reset() -> None:
    """Forget past failures (used in tests)."""
    _resting.clear()
