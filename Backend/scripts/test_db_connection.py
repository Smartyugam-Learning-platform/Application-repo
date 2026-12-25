"""Read-only Neon connectivity and PostgreSQL extension status check."""

import asyncio
import os
import socket
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import asyncpg


ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


def load_env_file(path: Path) -> dict[str, str]:
	"""Load simple KEY=VALUE entries without emitting their values."""
	values: dict[str, str] = {}
	for raw_line in path.read_text(encoding="utf-8").splitlines():
		line = raw_line.strip()
		if not line or line.startswith("#") or "=" not in line:
			continue
		key, value = line.split("=", 1)
		value = value.strip()
		if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
			value = value[1:-1]
		values[key.strip()] = value
	return values


def asyncpg_dsn(database_url: str) -> tuple[str, str]:
	"""Convert an async SQLAlchemy URL into a driver-compatible DSN and hostname."""
	parts = urlsplit(database_url)
	if parts.scheme not in {"postgresql+asyncpg", "postgresql", "postgres"}:
		raise ValueError("DATABASE_URL must be a PostgreSQL asyncpg URL.")
	query = [
		(key, value)
		for key, value in parse_qsl(parts.query, keep_blank_values=True)
		if key.lower() not in {"channel_binding", "sslmode"}
	]
	dsn = urlunsplit(parts._replace(scheme="postgresql", query=urlencode(query)))
	return dsn, parts.hostname or "(hostname unavailable)"


async def check_database(database_url: str) -> int:
	"""Connect read-only and print database version and extension status."""
	dsn, hostname = asyncpg_dsn(database_url)
	try:
		connection = await asyncpg.connect(dsn=dsn, ssl="require", timeout=15)
	except socket.gaierror:
		print(f"Connection: DNS lookup failed for {hostname}")
		return 1
	except Exception as error:
		print(f"Connection: FAILED ({type(error).__name__})")
		return 1

	try:
		version = await connection.fetchval("SELECT current_setting('server_version')")
		print("Connection: SUCCESS")
		print(f"PostgreSQL version: {version}")
		rows = await connection.fetch(
			"SELECT available.name, available.default_version, installed.extversion "
			"FROM pg_available_extensions AS available "
			"LEFT JOIN pg_extension AS installed ON installed.extname = available.name "
			"WHERE available.name IN ('vector', 'pg_trgm', 'unaccent') "
			"ORDER BY available.name"
		)
		statuses = {row["name"]: row for row in rows}
		for name in ("vector", "pg_trgm", "unaccent"):
			row = statuses.get(name)
			if row is None:
				print(f"Extension {name}: NOT AVAILABLE")
			elif row["extversion"]:
				print(f"Extension {name}: INSTALLED ({row['extversion']})")
			else:
				print(f"Extension {name}: AVAILABLE, NOT INSTALLED (default {row['default_version']})")
		return 0
	finally:
		await connection.close()


def main() -> int:
	"""Load the backend env file and run the read-only database check."""
	if not ENV_FILE.is_file():
		print("Connection: FAILED (Backend/.env not found)")
		return 1
	file_values = load_env_file(ENV_FILE)
	os.environ.update(file_values)
	database_url = os.environ.get("DATABASE_URL")
	if not database_url:
		print("Connection: FAILED (DATABASE_URL is missing)")
		return 1
	try:
		return asyncio.run(check_database(database_url))
	except ValueError as error:
		print(f"Connection: FAILED ({error})")
		return 1


if __name__ == "__main__":
	raise SystemExit(main())