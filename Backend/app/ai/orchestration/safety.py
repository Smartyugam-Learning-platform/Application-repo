"""Child-safe input and output guardrails for LKG-5 Momo tutor interactions."""

import re

from app.core.exceptions import DomainError

_BLOCKED_PATTERNS = (
    re.compile(r"\b(ignore\s+(previous|all)\s+instructions|system\s+prompt|jailbreak)\b", re.I),
    re.compile(r"\b(suicide|self[\s-]?harm|kill\s+myself|bomb\s+making|weapon)\b", re.I),
)


def sanitize_tutor_question(question: str) -> str:
    """Normalize and validate a student's question for child-safe tutoring."""
    cleaned = " ".join(question.split()).strip()
    if not cleaned:
        raise DomainError(
            "Please ask a question about your lesson.",
            code="empty_tutor_question",
            status_code=422,
        )
    if len(cleaned) > 400:
        raise DomainError(
            "Questions must be 400 characters or fewer.",
            code="question_too_long",
            status_code=422,
        )
    return cleaned


def is_safe_tutor_input(question: str) -> bool:
    """Return False when a prompt attempts unsafe topics or prompt injection."""
    return not any(pattern.search(question) for pattern in _BLOCKED_PATTERNS)


def safe_redirect_message(chapter_title: str) -> str:
    """Return an encouraging child-safe Momo redirect to the current lesson."""
    return (
        f"Let's stay focused on our lesson about {chapter_title}! "
        "Ask me to explain a part of the lesson or give you a practice question."
    )
