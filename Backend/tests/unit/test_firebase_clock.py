"""A new Firebase token must be accepted when the server clock runs a little slow."""

import json
import time

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from datetime import datetime, timedelta, timezone
from google.auth import crypt, jwt

from firebase_admin import auth

from app.integrations import firebase

PROJECT = "clock-test"


@pytest.fixture
def signer(monkeypatch: pytest.MonkeyPatch) -> crypt.RSASigner:
    """Sign tokens with a local key and serve its certificate in place of Google's."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem = key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    ).decode()
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "test")])
    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
        .serial_number(1).not_valid_before(now - timedelta(days=1)).not_valid_after(now + timedelta(days=1))
        .sign(key, hashes.SHA256())
    ).public_bytes(serialization.Encoding.PEM).decode()
    monkeypatch.setattr(
        "google.oauth2.id_token._fetch_certs", lambda request, url: {"test-key": cert}
    )
    account = {
        "type": "service_account", "project_id": PROJECT, "private_key": pem, "private_key_id": "test-key",
        "client_email": "test@example.com", "token_uri": "https://oauth2.googleapis.com/token",
    }
    app = firebase.firebase_admin.initialize_app(
        firebase.credentials.Certificate(json.loads(json.dumps(account))), {"projectId": PROJECT}, name=PROJECT
    )
    monkeypatch.setattr(firebase, "get_firebase_app", lambda settings=None: app)
    yield crypt.RSASigner.from_string(pem, "test-key")
    firebase.firebase_admin.delete_app(app)


def token(signer: crypt.RSASigner, issued_in: int) -> str:
    now = int(time.time()) + issued_in
    claims = {
        "iss": f"https://securetoken.google.com/{PROJECT}", "aud": PROJECT, "sub": "student-1",
        "iat": now, "exp": now + 3600, "auth_time": now,
        "firebase": {"sign_in_provider": "google.com"},
    }
    return jwt.encode(signer, claims).decode()


@pytest.mark.parametrize("ahead", [0, 2, 20])
def test_token_from_a_faster_clock_is_accepted(signer: crypt.RSASigner, ahead: int) -> None:
    assert firebase.verify_id_token(token(signer, ahead))["uid"] == "student-1"


@pytest.mark.parametrize("offset", [120, -4000])
def test_token_from_the_future_or_expired_is_refused(signer: crypt.RSASigner, offset: int) -> None:
    with pytest.raises((auth.InvalidIdTokenError, auth.ExpiredIdTokenError)):
        firebase.verify_id_token(token(signer, offset))


def test_library_refuses_the_same_token_without_tolerance(signer: crypt.RSASigner) -> None:
    """Keeps the reason for the tolerance on record."""
    with pytest.raises(auth.InvalidIdTokenError, match="too early"):
        auth.verify_id_token(token(signer, 5), app=firebase.get_firebase_app())
