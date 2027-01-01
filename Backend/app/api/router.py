"""Aggregate version 1 API routes."""

from fastapi import APIRouter

from app.api.v1 import (
	admin,
	auth,
	documents,
	explorers,
	health,
	jobs,
	learning,
	scholar,
	syllabi,
)

api_router = APIRouter()
for route_module in (health, auth, syllabi, documents, jobs, learning, explorers, scholar, admin):
	api_router.include_router(route_module.router)
