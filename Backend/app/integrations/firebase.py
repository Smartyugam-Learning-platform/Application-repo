"""Firebase Admin app initialization boundary using configured credentials."""

import json
from typing import Any

import firebase_admin
from firebase_admin import auth, credentials

from app.config import Settings, get_settings


def get_firebase_app(settings: Settings | None = None) -> firebase_admin.App:
	"""Return the default Firebase app, initializing it from configured JSON credentials."""
	config = settings or get_settings()
	try:
		return firebase_admin.get_app()
	except ValueError:
		if not config.firebase_credentials_json:
			raise RuntimeError("FIREBASE_CREDENTIALS_JSON must be configured.") from None
		service_account = json.loads(config.firebase_credentials_json)
		credential = credentials.Certificate(service_account)
		options = {"projectId": config.firebase_project_id} if config.firebase_project_id else None
		return firebase_admin.initialize_app(credential, options)


def verify_id_token(id_token: str, settings: Settings | None = None) -> dict[str, Any]:
	"""Verify a Firebase ID token and return its decoded claims."""
	app = get_firebase_app(settings)
	return auth.verify_id_token(id_token, app=app)
