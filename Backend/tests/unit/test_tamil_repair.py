"""Stray capitals that PDF extraction left inside Tamil words are removed."""

import pytest

from app.services.textbook_text import repair_tamil


@pytest.mark.parametrize(
    ("damaged", "clean"),
    [
        ("நோFோக்கங்கள்", "நோக்கங்கள்"),
        ("துணைDப்பாடம்", "துணைப்பாடம்"),
        ("திணைD ", "திணை "),
        ("தொEொன்மை", "தொன்மை"),
        ("பெHண்கள்", "பெண்கள்"),
        # Real English and labels next to Tamil stay as they are.
        ("தமிழ் DNA சோதனை", "தமிழ் DNA சோதனை"),
        ("பகுதி A", "பகுதி A"),
    ],
)
def test_stray_capitals(damaged: str, clean: str) -> None:
    assert repair_tamil(damaged) == clean
