"""OpenAI-compatible hosted LLM provider using stdlib urllib."""

import asyncio
import json
from urllib.request import Request, urlopen

from app.ai.llm.base import ACADEMIC_PROMPT, TutorGenerationRequest
from app.ai.llm.providers.mock import MockLLMProvider


class HostedLLMProvider:
    """Call an OpenAI-compatible chat completions endpoint with safe fallback."""

    def __init__(self, base_url: str, model: str, api_key: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.api_key = api_key
        self._fallback = MockLLMProvider()

    async def generate_tutor_reply(self, req: TutorGenerationRequest) -> str:
        context = "\n".join(req.context_excerpts[:4]) or req.lesson_text
        system_prompt = (
            "You are Momo, a warm, encouraging tutor for young students "
            f"({req.grade_code}, {req.board}). Answer simply in 2-4 short sentences "
            f"using only the provided {req.subject_name} / {req.chapter_title} lesson context."
        )
        if req.persona == "academic":
            system_prompt = ACADEMIC_PROMPT.format(req=req)
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": f"Lesson context:\n{context}\n\nStudent question: {req.question}",
                    },
                ],
                "temperature": 0.3,
                "max_tokens": 220,
            }
        ).encode("utf-8")

        def _post() -> str:
            request = Request(
                f"{self.base_url}/chat/completions",
                data=payload,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urlopen(request, timeout=20) as response:
                data = json.loads(response.read().decode("utf-8"))
            return str(data["choices"][0]["message"]["content"]).strip()

        try:
            reply = await asyncio.to_thread(_post)
            return reply or await self._fallback.generate_tutor_reply(req)
        except Exception:
            return await self._fallback.generate_tutor_reply(req)
