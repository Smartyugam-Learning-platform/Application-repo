"""FastAPI application construction and non-AI API registration."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from threading import Thread

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.middleware import CorrelationIdMiddleware
from app.db.session import dispose_engine
from app.services import textbook_search


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
	"""Prepare the textbook search, and dispose database resources on shutdown."""
	Thread(target=textbook_search.index, name="textbook-search", daemon=True).start()
	yield
	await dispose_engine()


def create_app() -> FastAPI:
	"""Create and configure the FastAPI application."""
	settings = get_settings()
	configure_logging()
	application = FastAPI(title="Smartyugam API", lifespan=lifespan)
	application.add_middleware(CorrelationIdMiddleware)
	application.add_middleware(
		CORSMiddleware,
		allow_origins=settings.allowed_origins_list,
		allow_credentials=True,
		allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allow_headers=["Authorization", "Content-Type", "X-Request-ID", "X-Correlation-ID"],
	)
	application.include_router(api_router)
	register_exception_handlers(application)
	return application


app = create_app()
