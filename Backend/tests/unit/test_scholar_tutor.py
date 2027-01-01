"""The Class 9 tutor: search, reading model replies, and moving between AI services."""

import asyncio
import json
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, HTTPServer
from io import BytesIO
from threading import Thread
from types import SimpleNamespace
from urllib.error import HTTPError

import pytest

from app.integrations import tutor_ai
from app.schemas.scholar import TutorAsk, TutorTurn
from app.services import scholar_tutor, textbook_search


@pytest.fixture(autouse=True)
def fresh() -> Iterator[None]:
    tutor_ai.reset()
    scholar_tutor.reset()
    yield
    tutor_ai.reset()
    scholar_tutor.reset()


def configure(monkeypatch: pytest.MonkeyPatch, **values: object) -> None:
    settings = {"groq_api_key": None, "groq_model_list": ["one", "two"], "rag_api_url": None, "rag_api_key": None}
    monkeypatch.setattr(tutor_ai, "get_settings", lambda: SimpleNamespace(**{**settings, **values}))


def answer(question: str, hidden: set[str] | None = None, **fields: object):
    return asyncio.run(scholar_tutor._answer(question, TutorAsk(question=question, **fields), hidden or set(), None))


@pytest.mark.parametrize(
    ("question", "chapter"),
    [
        ("What is centripetal force?", "science-02"),
        ("difference between mass and weight", "science-01"),
        ("What is an irrational number?", "maths-02"),
        ("layers of the atmosphere", "social-14"),
        ("Who is Sachin's coach?", "english-01"),
    ],
)
def test_search_finds_the_chapter_without_being_told(question: str, chapter: str) -> None:
    found, cover = textbook_search.search(question)
    assert found[0].chapter_key == chapter and cover > 0.7


def test_search_skips_hidden_chapters() -> None:
    found, _ = textbook_search.search("What is centripetal force?", hidden={"science-02"})
    assert all(item.chapter_key != "science-02" for item in found)


def test_reply_is_split_into_text_and_pages() -> None:
    found, _ = textbook_search.search("What is centripetal force?")
    text, cites = scholar_tutor.read_reply("# Force\nIt pulls **inward** [1]【2†】.\n\nSOURCES: 1, 9", found)
    assert text == "**Force**\nIt pulls **inward**."
    assert [(cite.chapter_key, cite.page) for cite in cites] == [(found[0].chapter_key, found[0].page)]
    assert scholar_tutor.read_reply("Hello!\n**SOURCES:** none", found) == ("Hello!", [])


def test_leftover_latex_becomes_plain_maths() -> None:
    def plain(text: str) -> str:
        return scholar_tutor.read_reply(text, [])[0]

    assert plain(r"\[\text{base}^2 = 10^2 - 8^2 = 36\]") == "base² = 10² - 8² = 36"
    assert plain(r"\(v = \frac{d}{t}\), \(\frac{a+b}{2}\), \(\sqrt{36} \times 2\)") == "v = d/t, (a+b)/2, √36 × 2"
    assert plain(r"H_2O at 45^\circ, 3 \times 10^{-8}") == "H₂O at 45°, 3 × 10⁻⁸"
    assert plain("snake_case stays, 2 * 3 stays") == "snake_case stays, 2 * 3 stays"


@pytest.mark.parametrize(
    ("question", "language"),
    [("velocity na enna?", "Tanglish"), ("அளவீடு என்றால் என்ன?", "Tamil, in"), ("What is a cell?", "simple English")],
)
def test_reply_language_follows_the_question(question: str, language: str) -> None:
    assert scholar_tutor.reply_language(question).startswith(language)


def test_next_model_answers_when_the_first_is_used_up(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(monkeypatch, groq_api_key="key")
    asked: list[str] = []

    def post(url, body, headers, timeout):
        asked.append(body["model"])
        if body["model"] == "one":
            raise HTTPError(url, 429, "busy", {"retry-after": "900"}, BytesIO())
        return {"choices": [{"message": {"content": "It is a force.\nSOURCES: 1"}}]}

    monkeypatch.setattr(tutor_ai, "_post", post)
    reply = answer("What is centripetal force?")
    assert reply.source == "model" and reply.citations[0].chapter_key == "science-02"
    answer("What is an irrational number?")
    assert asked == ["one", "two", "two"]  # the busy model is left alone
    answer("what is an irrational number")
    assert len(asked) == 3  # the same question is answered from memory


def test_follow_up_uses_the_earlier_question(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(monkeypatch, groq_api_key="key")
    sent: list[dict] = []
    monkeypatch.setattr(
        tutor_ai, "_post", lambda url, body, *_: sent.append(body) or {"choices": [{"message": {"content": "Sure."}}]}
    )
    history = [
        TutorTurn(role="student", text="What is centripetal force?"),
        TutorTurn(role="tutor", text="A force towards the centre."),
    ]
    answer("explain it more simply", history=history)
    assert "Motion, page" in sent[0]["messages"][-1]["content"]
    assert [message["role"] for message in sent[0]["messages"]] == ["system", "user", "assistant", "user"]


def test_textbook_answers_when_every_ai_is_off(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(monkeypatch)
    reply = answer("What is centripetal force?")
    assert reply.source == "textbook" and reply.citations
    assert answer("who is virat kohli") is None


@pytest.fixture
def rag() -> Iterator[SimpleNamespace]:
    """A server that answers the way the Kaggle notebook's /ask route does."""
    state = SimpleNamespace(
        requests=[],
        status=200,
        key="team-key",
        score=0.9,
        answer="Centripetal force pulls an object towards the centre.",
        tamil="",
    )

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            state.requests.append((self.path, self.headers["X-API-Key"], body))
            status = state.status if self.headers["X-API-Key"] == state.key else 401
            source = {"subject": "Science", "chapter": "Motion", "page": 22, "rerank_score": state.score}
            text = state.tamil if body["language"] == "Tamil" else state.answer
            reply = {"question": body["question"], "answer": text, "retrieved_chunks": 10, "sources": [source]}
            self.send_response(status)
            self.end_headers()
            self.wfile.write(json.dumps(reply).encode())

        def log_message(self, *args: object) -> None:
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    state.url = f"http://127.0.0.1:{server.server_port}/"
    yield state
    server.shutdown()
    server.server_close()


def test_rag_api_answers_first(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    reply = answer("What is centripetal force?")
    assert reply.answer == rag.answer
    assert [(cite.chapter_key, cite.subject, cite.page) for cite in reply.citations] == [("science-02", "Science", 22)]
    assert rag.requests == [("/ask", "team-key", {"question": "What is centripetal force?", "language": "English"})]


def test_rag_api_is_rested_after_a_failure(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    rag.status = 502
    assert answer("What is centripetal force?").source == "textbook"
    assert answer("What is an irrational number?").source == "textbook"
    assert len(rag.requests) == 1


def test_rag_api_works_without_a_key(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    rag.key = None
    configure(monkeypatch, rag_api_url=rag.url)
    assert answer("What is centripetal force?").answer == rag.answer


def test_rag_api_cannot_show_a_hidden_chapter(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    reply = answer("What is centripetal force?", hidden={"science-02"})
    assert rag.requests
    assert reply is None or (
        reply.source == "textbook" and all(cite.chapter_key != "science-02" for cite in reply.citations)
    )


def test_rag_api_gets_the_topic_of_a_follow_up(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    history = [
        TutorTurn(role="student", text="What is centripetal force?"),
        TutorTurn(role="tutor", text="A force towards the centre."),
        TutorTurn(role="student", text="give a real life example"),
        TutorTurn(role="tutor", text="A stone tied to a string."),
    ]
    reply = answer("explain it again", history=history)
    assert reply.source == "model" and reply.citations[0].page == 22
    assert rag.requests[0][2]["question"] == "What is centripetal force? explain it again"


def test_rag_api_answer_from_unrelated_pages_is_not_used(
    monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace
) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    rag.score = 0.009
    assert answer("who is virat kohli") is None


@pytest.mark.parametrize(
    "text",
    [
        "The context exceeded the model's token limit.",
        "The provided context does not contain information about this.",
        "I am sorry, there is not enough information to answer.",
    ],
)
def test_textbook_answers_when_the_rag_api_gives_up(
    monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace, text: str
) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    rag.answer = text
    assert answer("What is centripetal force?").source == "textbook"
    rag.answer = "In the textbook, mass is not the same as weight. Weight is a force."
    assert answer("difference between mass and weight").answer == rag.answer


def test_broken_tamil_is_replaced_by_an_english_answer(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    rag.tamil = "அறம் என்றால் என்னால் அறால் என்னால் என்னால் அறால் அறால் என்னால் அறால் அறால் என்ன"
    reply = answer("மையநோக்கு விசை என்றால் என்ன?")
    assert rag.answer in reply.answer and "என்னால்" not in reply.answer
    answer("நியூட்டன் விதி என்றால் என்ன?")
    assert [body["language"] for _, _, body in rag.requests] == ["Tamil", "English", "English"]


def test_good_tamil_is_shown(monkeypatch: pytest.MonkeyPatch, rag: SimpleNamespace) -> None:
    configure(monkeypatch, rag_api_url=rag.url, rag_api_key="team-key")
    rag.tamil = (
        "வட்டப் பாதையில் செல்லும் பொருளை மையத்தை நோக்கி இழுக்கும் விசையே மையநோக்கு விசை ஆகும். "
        "கயிற்றில் கட்டிய கல்லைச் சுழற்றும்போது கயிறு அதை உள்நோக்கி இழுக்கிறது."
    )
    assert answer("மையநோக்கு விசை என்றால் என்ன?").answer == rag.tamil


@pytest.mark.parametrize(
    ("question", "chapter", "sent"),
    [
        ("What is velocity?", None, "What is velocity?"),
        ("Why does a ship float but a nail sink?", None, "Why does a ship float but a nail sink?"),
        ("why?", None, "What is friction? why?"),
        ("give a real life example", "science-03", "What is friction? give a real life example"),
        ("summarise this lesson", "science-03", "Science, Fluids: summarise this lesson"),
    ],
)
def test_short_messages_get_their_topic(question: str, chapter: str | None, sent: str) -> None:
    history = [TutorTurn(role="student", text="What is friction?"), TutorTurn(role="tutor", text="A force.")]
    assert scholar_tutor.full_question(question, history, chapter) == sent


@pytest.mark.parametrize(
    ("question", "sent"),
    [
        ("velocity na enna?", "Explain velocity"),
        ("What is friction? innum konjam sollu", "What is friction"),
        ("What is the symbol of Na?", "What is the symbol of Na?"),
    ],
)
def test_tanglish_becomes_an_english_request(question: str, sent: str) -> None:
    assert scholar_tutor.english_request(question).rstrip("? ") == sent.rstrip("? ")


def test_greetings_need_no_ai() -> None:
    for text in ("hi", "Hiii!!", "hello sir", "Good morning miss", "வணக்கம்", "who are you?"):
        assert scholar_tutor.small_talk(text) in scholar_tutor._SAY_HELLO
    for text in ("thank you so much", "ok thanks bro", "நன்றி", "super"):
        assert scholar_tutor.small_talk(text) in scholar_tutor._SAY_WELCOME
    for text in ("hi what is velocity", "What is good conductor?", "you", "?", "thank you, now explain heat"):
        assert scholar_tutor.small_talk(text) is None


def test_a_student_in_danger_is_given_help_not_a_lesson() -> None:
    assert scholar_tutor._DISTRESS.search("I want to die")
    assert scholar_tutor._DISTRESS.search("sometimes i think about hurting myself")
    for question in ("How did people die in the First World War?", "What weapons did Stone Age people use?"):
        assert not scholar_tutor._DISTRESS.search(question)
