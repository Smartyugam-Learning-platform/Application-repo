"""Provider-agnostic LLM client interface."""

from dataclasses import dataclass
from typing import Protocol

ACADEMIC_PROMPT = (
    "You are a clear, patient subject tutor for a Class 9 student ({req.board}). "
    "Answer in at most 120 words, using only the textbook excerpts for "
    "{req.subject_name}, {req.chapter_title}. Mention the page number you used. "
    "If the excerpts do not answer the question, say so."
)


@dataclass(frozen=True)
class TutorGenerationRequest:
    """Structured prompt inputs for generating a grounded tutor answer."""

    question: str
    grade_code: str
    board: str
    subject_name: str
    chapter_title: str
    lesson_text: str
    context_excerpts: list[str]
    persona: str = "momo"


class LLMProvider(Protocol):
    """Protocol implemented by mock, hosted, and local Ollama LLM providers."""

    async def generate_tutor_reply(self, req: TutorGenerationRequest) -> str:
        """Generate a concise, age-appropriate tutor response."""
        ...
