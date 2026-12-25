"""Cloudinary media and PDF storage integration boundary."""

from typing import Any
from urllib.parse import urlsplit

import cloudinary
import cloudinary.api
import cloudinary.uploader

from app.config import Settings, get_settings


def resolve_cloudinary_credentials(settings: Settings | None = None) -> dict[str, str]:
	"""Resolve Cloudinary credentials from explicit settings or CLOUDINARY_URL."""
	config = settings or get_settings()
	cloud_name = config.cloudinary_cloud_name
	api_key = config.cloudinary_api_key
	api_secret = config.cloudinary_api_secret

	if config.cloudinary_url and not (cloud_name and api_key and api_secret):
		parts = urlsplit(config.cloudinary_url)
		if parts.scheme != "cloudinary" or not parts.hostname or not parts.username or not parts.password:
			raise ValueError("CLOUDINARY_URL must have the format cloudinary://<api_key>:<api_secret>@<cloud_name>.")
		cloud_name = cloud_name or parts.hostname
		api_key = api_key or parts.username
		api_secret = api_secret or parts.password

	required = {
		"CLOUDINARY_CLOUD_NAME": cloud_name,
		"CLOUDINARY_API_KEY": api_key,
		"CLOUDINARY_API_SECRET": api_secret,
	}
	missing = [name for name, value in required.items() if not value]
	if missing:
		raise RuntimeError(f"Missing Cloudinary configuration: {', '.join(missing)}.")

	return {
		"cloud_name": str(cloud_name),
		"api_key": str(api_key),
		"api_secret": str(api_secret),
	}


def configure_cloudinary(settings: Settings | None = None) -> dict[str, str]:
	"""Configure the global Cloudinary SDK client and return the active credentials."""
	credentials = resolve_cloudinary_credentials(settings)
	cloudinary.config(
		cloud_name=credentials["cloud_name"],
		api_key=credentials["api_key"],
		api_secret=credentials["api_secret"],
		secure=True,
	)
	return credentials


def upload_pdf(
	file_obj: Any,
	public_id: str | None = None,
	settings: Settings | None = None,
) -> dict[str, Any]:
	"""Upload a PDF file to the configured Cloudinary folder."""
	config = settings or get_settings()
	configure_cloudinary(config)
	options: dict[str, Any] = {
		"folder": config.cloudinary_folder,
		"resource_type": "raw",
		"use_filename": True,
		"unique_filename": public_id is None,
	}
	if public_id:
		options["public_id"] = public_id
	return cloudinary.uploader.upload(file_obj, **options)


def delete_pdf(public_id: str, settings: Settings | None = None) -> dict[str, Any]:
	"""Delete an uploaded PDF from Cloudinary by its public ID."""
	configure_cloudinary(settings)
	return cloudinary.uploader.destroy(public_id, resource_type="raw")
