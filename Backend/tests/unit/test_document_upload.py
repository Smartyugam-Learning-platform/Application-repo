"""Unit tests for PDF upload validation and mocked Cloudinary helper calls."""

from io import BytesIO

import cloudinary
import pytest
from pypdf import PdfWriter

from app.config import Settings
from app.integrations import cloudinary as cloudinary_integration
from app.services.document_service import validate_pdf


def make_pdf(*, pages: int = 1, password: str | None = None) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=72, height=72)
    if password is not None:
        writer.encrypt(password)
    buffer = BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def test_pdf_validation_accepts_valid_small_pdf() -> None:
    validate_pdf("course.pdf", make_pdf(), max_upload_mb=1, max_pdf_pages=10)


def test_pdf_validation_rejects_pdf_exceeding_page_limit() -> None:
    from app.core.exceptions import DomainError

    with pytest.raises(DomainError) as exc_info:
        validate_pdf("course.pdf", make_pdf(pages=2), max_upload_mb=1, max_pdf_pages=1)
    assert exc_info.value.code == "too_many_pdf_pages"
    assert exc_info.value.status_code == 422


def test_pdf_validation_rejects_corrupt_pdf() -> None:
    from app.core.exceptions import DomainError

    with pytest.raises(DomainError) as exc_info:
        validate_pdf("course.pdf", b"%PDF-1.7 not a valid PDF body", max_upload_mb=1)
    assert exc_info.value.code == "invalid_pdf"
    assert "corrupt" in exc_info.value.message.lower()


def test_pdf_validation_rejects_encrypted_pdf() -> None:
    from app.core.exceptions import DomainError

    with pytest.raises(DomainError) as exc_info:
        validate_pdf("course.pdf", make_pdf(password="not-shared"), max_upload_mb=1)
    assert exc_info.value.code == "invalid_pdf"
    assert "encrypted" in exc_info.value.message.lower()


def test_pdf_validation_rejects_non_pdf_file() -> None:
    from app.core.exceptions import DomainError

    with pytest.raises(DomainError) as exc_info:
        validate_pdf("course.pdf", b"not a pdf", max_upload_mb=1)
    assert exc_info.value.code == "invalid_pdf"


def test_pdf_validation_rejects_size_over_limit() -> None:
    from app.core.exceptions import DomainError

    with pytest.raises(DomainError) as exc_info:
        validate_pdf("course.pdf", make_pdf(), max_upload_mb=0)
    assert exc_info.value.status_code == 413


def test_cloudinary_pdf_upload_calls_sdk_with_raw_resource(monkeypatch: pytest.MonkeyPatch) -> None:
    configured: list[dict[str, object]] = []
    uploaded: list[tuple[object, dict[str, object]]] = []
    monkeypatch.setattr(cloudinary, "config", lambda **kwargs: configured.append(kwargs))
    monkeypatch.setattr(
        cloudinary.uploader,
        "upload",
        lambda file_obj, **kwargs: uploaded.append((file_obj, kwargs)) or {"public_id": "pdf-id"},
    )
    settings = Settings(
        cloudinary_cloud_name="test-cloud",
        cloudinary_api_key="test-key",
        cloudinary_api_secret="test-secret",
        cloudinary_folder="test-folder",
    )

    result = cloudinary_integration.upload_pdf(BytesIO(b"%PDF-test"), public_id="sample", settings=settings)

    assert result["public_id"] == "pdf-id"
    assert configured[0]["cloud_name"] == "test-cloud"
    assert uploaded[0][1]["resource_type"] == "raw"
    assert uploaded[0][1]["public_id"] == "sample"
