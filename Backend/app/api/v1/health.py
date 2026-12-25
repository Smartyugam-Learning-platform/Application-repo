"""Public service health route."""

from fastapi import APIRouter, Response

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
	return {"status": "ok"}


@router.head("/health")
async def health_head() -> Response:
	return Response(status_code=200)
