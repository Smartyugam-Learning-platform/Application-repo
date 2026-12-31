"""Provider-agnostic LLM client interface."""

from dataclasses import dataclass
from typing import Protocol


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


class LLMProvider(Protocol):
    """Protocol implemented by mock, hosted, and local Ollama LLM providers."""

    async def generate_tutor_reply(self, req: TutorGenerationRequest) -> str:
        """Generate a concise, age-appropriate tutor response."""
        ...
