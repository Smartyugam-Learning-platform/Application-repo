"""Deterministic lesson-grounded mock LLM provider for Momo (LKG-5)."""

import re

from app.ai.llm.base import TutorGenerationRequest


class MockLLMProvider:
    """Rule-based lesson-grounded Momo provider when external LLM keys are absent."""

    async def generate_tutor_reply(self, req: TutorGenerationRequest) -> str:
        query = req.question.lower()
        keywords = {word for word in re.findall(r"[a-z0-9]{3,}", query)}
        candidates = [*req.context_excerpts]
        if req.lesson_text.strip():
            candidates.extend(
                part.strip()
                for part in re.split(r"(?<=[.!?])\s+", req.lesson_text)
                if part.strip()
            )

        if "practice" in query or "quiz" in query or "question" in query:
            snippet = candidates[0] if candidates else f"We are learning {req.chapter_title}."
            return (
                f"Here is a quick check from {req.chapter_title}: "
                f"{snippet} Can you explain the key idea in your own words?"
            )

        if "explain" in query or "summary" in query or "lesson" in query:
            summary = " ".join(candidates[:2]).strip()
            if summary:
                return f"In {req.chapter_title} ({req.subject_name}): {summary}"

        best_match = ""
        best_score = 0
        for passage in candidates:
            lowered = passage.lower()
            overlap = sum(1 for word in keywords if word in lowered)
            if overlap > best_score:
                best_score = overlap
                best_match = passage

        if best_score > 0 and best_match:
            return best_match

        fallback = candidates[0] if candidates else ""
        if fallback:
            return (
                f"Great question about {req.chapter_title}! "
                f"Here is what our lesson says: {fallback}"
            )
        return (
            f"Let's explore {req.chapter_title} together! "
            "Try asking me to explain this lesson or give you a practice question."
        )
