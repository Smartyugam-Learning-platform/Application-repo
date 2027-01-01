"""Local Ollama LLM provider using stdlib urllib."""

import asyncio
import json
from urllib.request import Request, urlopen

from app.ai.llm.base import ACADEMIC_PROMPT, TutorGenerationRequest
from app.ai.llm.providers.mock import MockLLMProvider


class OllamaLLMProvider:
    """Call a local or self-hosted Ollama /api/chat endpoint with safe fallback."""

    def __init__(self, base_url: str, model: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self._fallback = MockLLMProvider()

    async def generate_tutor_reply(self, req: TutorGenerationRequest) -> str:
        context = "\n".join(req.context_excerpts[:4]) or req.lesson_text
        payload = json.dumps(
            {
                "model": self.model,
                "stream": False,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            ACADEMIC_PROMPT.format(req=req)
                            if req.persona == "academic"
                            else "You are Momo, a gentle primary-school tutor "
                            f"({req.grade_code}, {req.board}). Answer in 2-4 simple sentences."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Lesson:\n{context}\n\nQuestion: {req.question}",
                    },
                ],
            }
        ).encode("utf-8")

        def _post() -> str:
            request = Request(
                f"{self.base_url}/api/chat",
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urlopen(request, timeout=20) as response:
                data = json.loads(response.read().decode("utf-8"))
            return str(data["message"]["content"]).strip()

        try:
            reply = await asyncio.to_thread(_post)
            return reply or await self._fallback.generate_tutor_reply(req)
        except Exception:
            return await self._fallback.generate_tutor_reply(req)
