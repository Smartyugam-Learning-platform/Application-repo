"""Search every Class 9 textbook chapter at once. Runs in memory from the content files."""

import math
import re
from collections import Counter
from collections.abc import Collection, Iterable
from dataclasses import dataclass
from functools import lru_cache
from threading import Lock

from app.services import class09_content as content
from app.services.textbook_text import LOST_FORMULA

_STOP = frozenset(
    "the and for are was were what which when where who why how does did can could would should "
    "this that these those with from into about between define explain describe give tell write "
    "mean meaning means have has had its their there you your please example examples difference "
    "than then them they will not one two all any some each other let get make use used just also "
    "help know need want understand simple simply easy words word answer question lesson chapter "
    "more again another summarise summarize summary "
    # Tamil written in English letters
    "enna yenna epdi eppadi yen ethuku edhuku sollu sollunga solu pannu panna irukku iruku bro "
    "anna akka puriyala puriyalai venum vendum konjam ithu idhu athu adhu oru mattum theriyala".split()
)
_TAMIL_STOP = tuple("என்றா என்ன எப்படி ஏன் யாது யாவை விளக் கூறுக எழுது பற்றி எவை எது ஆகும்".split())
_K1, _B = 1.4, 0.6
_CHUNK = 650


@dataclass(frozen=True)
class Passage:
    """A short piece of a textbook page."""

    chapter_key: str
    page: int
    heading: str
    text: str


@dataclass(frozen=True)
class _Index:
    passages: tuple[Passage, ...]
    terms: tuple[Counter[str], ...]
    titles: tuple[frozenset[str], ...]
    lengths: tuple[int, ...]
    where: dict[str, tuple[int, ...]]
    average: float


def _stem(word: str) -> str:
    if "\u0b80" <= word[0] <= "\u0bff":
        return word[:5]
    for ending in ("ations", "ation", "ing", "ies", "ed", "es", "s"):
        if word.endswith(ending) and len(word) - len(ending) >= 4:
            return word[: -len(ending)]
    return word


def terms(text: str) -> list[str]:
    """Return the words of a text that are worth searching for."""
    words = re.findall(r"[a-z0-9]{3,}|[\u0b80-\u0bff]{3,}", text.lower())
    return [_stem(word) for word in words if word not in _STOP and not word.startswith(_TAMIL_STOP)]


def _passages() -> Iterable[Passage]:
    for key in content.chapters_by_key():
        for page in content.load_lesson(key):
            heading, parts = "", []
            for block in page.blocks:
                if block.type in {"heading", "subheading"}:
                    if parts:
                        yield Passage(key, page.page, heading, " ".join(parts))
                    heading, parts = block.text, []
                    continue
                if block.type == "list":
                    text = " ".join(f"{item.get('marker', '')} {item['text']}".strip() for item in block.items)
                elif block.type == "table":
                    text = "; ".join(" | ".join(row) for row in block.rows)
                elif block.type == "labels":
                    continue
                else:
                    text = block.text
                text = text.replace(LOST_FORMULA, "(formula on this page)").strip()
                if not text:
                    continue
                if parts and sum(map(len, parts)) + len(text) > _CHUNK:
                    yield Passage(key, page.page, heading, " ".join(parts))
                    parts = []
                parts.append(text)
            if parts:
                yield Passage(key, page.page, heading, " ".join(parts))


_lock = Lock()


@lru_cache(maxsize=1)
def _build() -> _Index:
    passages = tuple(item for item in _passages() if len(item.text) > 30)
    chapters = content.chapters_by_key()
    counted = tuple(Counter(terms(item.text)) for item in passages)
    titles = tuple(frozenset(terms(f"{chapters[item.chapter_key].title} {item.heading}")) for item in passages)
    where: dict[str, list[int]] = {}
    for number, (body, title) in enumerate(zip(counted, titles, strict=True)):
        for term in body.keys() | title:
            where.setdefault(term, []).append(number)
    lengths = tuple(sum(body.values()) for body in counted)
    return _Index(
        passages, counted, titles, lengths, {term: tuple(at) for term, at in where.items()}, sum(lengths) / len(lengths)
    )


def index() -> _Index:
    """Return the search index, building it once. The first call takes a few seconds."""
    with _lock:
        return _build()


def search(
    question: str, *, hidden: Collection[str] = (), chapter_key: str | None = None, limit: int = 4
) -> tuple[list[Passage], float]:
    """Return the best passages and how much of the question they cover, from 0 to 1."""
    wanted = set(terms(question))
    if not wanted:
        return [], 0.0
    data = index()
    total = len(data.passages)
    weight = {term: math.log(1 + total / (1 + len(data.where.get(term, ())))) for term in wanted}
    scored = []
    for number in {at for term in wanted for at in data.where.get(term, ())}:
        item = data.passages[number]
        if item.chapter_key in hidden:
            continue
        body, title = data.terms[number], data.titles[number]
        size = _K1 * (1 - _B + _B * data.lengths[number] / data.average)
        score = found = 0.0
        for term in wanted:
            count = body[term]
            if count or term in title:
                found += weight[term]
                score += weight[term] * (count * (_K1 + 1) / (count + size) + (0.8 if term in title else 0))
        cover = found / sum(weight.values())
        score *= cover
        if item.text.count("?") > 2 or "____" in item.text:
            score *= 0.6  # exercises repeat the words but do not explain them
        if item.chapter_key == chapter_key:
            score *= 1.5
        scored.append((score, -number, cover))
    scored.sort(reverse=True)
    if not scored:
        return [], 0.0
    best = scored[0][0]
    chosen = [(data.passages[-number], cover) for score, number, cover in scored[:limit] if score >= best * 0.4]
    return [item for item, _ in chosen], max(cover for _, cover in chosen)
