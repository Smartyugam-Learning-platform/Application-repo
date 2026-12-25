"""Read-only Cloudinary connectivity check."""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
	sys.path.insert(0, str(BACKEND_DIR))

import cloudinary.api  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.integrations.cloudinary import configure_cloudinary  # noqa: E402


def main() -> int:
	"""Load backend settings, configure Cloudinary, and ping the Admin API."""
	try:
		settings = get_settings()
		credentials = configure_cloudinary(settings)
		result = cloudinary.api.ping()
	except Exception as error:
		print(f"Cloudinary: FAILED ({error})")
		return 1

	status = result.get("status", "unknown")
	print(f"Cloudinary: SUCCESS (cloud_name={credentials['cloud_name']}, status={status})")
	return 0


if __name__ == "__main__":
	raise SystemExit(main())
