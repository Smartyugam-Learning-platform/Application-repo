"""Turn raw textbook page text into clean, structured lesson blocks.

The stored page text is never modified. This module removes print marks, repairs
characters that were damaged when the PDF text was extracted, and groups lines into
headings, paragraphs, lists, tables, and captions. It never rewrites the wording.

A formula whose layout was lost in extraction cannot be rebuilt reliably, so it is
replaced with ``LOST_FORMULA`` and the reader is pointed to the textbook page.
"""

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from difflib import SequenceMatcher

LOST_FORMULA = "\ufffc"
_VERSE = "\u2028"

_PRINT_MARK = re.compile(
    r"\.indd\b|^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\s+\d{1,2}:\d{2}|^(?:www\.)?tnkalvi\.|^\s*T\s*$",
    re.IGNORECASE,
)
_BULLET_GLYPHS = (
    "•●■◦▪\x84\x99\x8f¾Ø\uf0b7\uf0d8\uf0a9\uf0e6\uf0a8\uf0f7\uf0aa\uf0ae\uf0fc\uf076"
    "\uf09c\uf0ea\uf06e\uf0f0\uf0e1\uf051\uf04d\uf0bb"
)
_GLYPH_BULLET = re.compile(rf"^\s*[{re.escape(_BULLET_GLYPHS)}]\s*")
# Some pages keep only the control character that stood before a bullet.
_BARE_BULLET = re.compile(rf"(?m)^\x03[ \t]*\n(?=[^\n]*\w)(?!\s*[{re.escape(_BULLET_GLYPHS)}\x03])")
_MARKER = re.compile(
    r"^\s*(\((?:[ivx]{1,5}|[a-hA-H]|\d{1,2})\)|(?:[ivx]{1,5}|[a-e]|\d{1,2})[.)])(?:\s+|(?=[A-Z“‘{])|$)"
)
_INLINE_MARKER = re.compile(r"(?:\t\s*|\s{2,})(?=\((?:[ivx]{1,5}|[a-h])\)\s*\S)")
_CAPTION = re.compile(r"^(?:Figure|Fig\.?|Table|Picture|Map)\s*\d+(?:\.\d+)*[a-z]?\.?(?:\s+[A-Z(“‘].*|\s*)$")
_LABEL = re.compile(
    r"^(?:Activity\s*[-–]?\s*\d*|Notes?|Do [Yy]ou [Kk]now\s*\??|More to [Kk]now|Info\s?bits?|"
    r"Thinking Corner|Progress Check|Try [Tt]hese|Example\s+\d+(?:\.\d+)?|Solution\s*\d*|"
    r"Problem\s*\d*|Result|Fact|Test [Yy]ourself|HOTS|ICT CORNER|ICT Corner)\s*:?$"
)
_SECTION = re.compile(
    r"^(?:EXERCISES?|Exercise\s+\d+(?:\.\d+)?|TEXTUAL EVALUATION|EVALUATION|Points to [Rr]emember|SUMMARY|Summary|Recap|"
    r"GLOSSARY|Glossary|A-Z GLOSSARY|REFERENCE BOOKS?|Reference [Bb]ooks?|INTERNET RESOURCES?|"
    r"Internet [Rr]esources?|Learning Objectives?|Learning Outcomes?|Introduction|Multiple Choice Questions|"
    r"[IVX]{1,5}\.\s+[A-Z].{3,80})$"
)
_NUMBERED = re.compile(r"^(\d{1,2}\.\d{1,2}(?:\.\d{1,2})?)\.?\s*([A-Z(‘“].{2,70})$")
_EQUATION = re.compile(r"^(?:[^=.]{0,48}?)=\s*\S|^[∴⇒=]")
_DEFINITION = re.compile(r"^[A-Z][\w’' ()-]{2,34}:\s+\S|^[A-Z][\w’' -]{2,30}\s[–-]\s+[A-Z]\S*\s")
_TERMINAL = re.compile(r"[.?!:;”\"’)\]।]\s*$")
_TAMIL_SECTION = re.compile(
    r"^(?:சொல்லும் பொருளும்|பாடலின் பொருள்|இலக்கணக் குறிப்பு|பகுபத உறுப்பிலக்கணம்|நூல் வெளி|"
    r"கற்பவை கற்றபின்|திறன் அறிவோம்|பலவுள் தெரிக|குறுவினா|சிறுவினா|நெடுவினா|மொழியை ஆள்வோம்|"
    r"மொழியோடு விளையாடு|தெரிந்து தெளிவோம்|நிற்க அதற்குத் தக|அறிவை விரிவு செய்|இணையத்தில் காண்க|"
    r"எத்திசையும் புகழ் மணக்க|கலைச்சொல் அறிவோம்|யார் இவர்|தெரியுமா|முன்தோன்றிய மூத்தகுடி|செயல்திட்டம்|"
    r"கற்றல் நோக்கங்கள்|நுழையும்முன்|பொருள்|பாடலின் பொருள்)\s*[.…!?]*$"
)
_TAMIL = re.compile(r"[\u0b80-\u0bff]")
_ELEMENTS = frozenset(
    "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Cr Mn Fe Co Ni Cu Zn Br Ag Sn I Ba Pt Au Hg Pb".split()
)
_DIATOMIC = frozenset({"H2", "O2", "N2", "Cl2", "Br2", "I2", "F2", "O3", "P4", "S8"})
_FORMULA = re.compile(r"(?<![\w.])(?:[A-Z][a-z]?\d{0,2}|\((?:[A-Z][a-z]?\d{0,2})+\)\d{0,2}){1,8}(?![\w])")
_SUPER = str.maketrans("0123456789–−-+", "⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁻⁻⁺")
_SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")


@dataclass
class Topic:
    """The syllabus topic fields that heading detection needs."""

    title: str
    number: str | None = None
    page: int | None = None
    key: str | None = None


@dataclass
class Block:
    """One piece of lesson content."""

    type: str
    text: str = ""
    items: list[dict[str, str]] = field(default_factory=list)
    rows: list[list[str]] = field(default_factory=list)
    number: str | None = None
    topic_key: str | None = None

    def as_dict(self) -> dict[str, object]:
        """Return the block without its unused fields."""
        data: dict[str, object] = {"type": self.type}
        for name in ("text", "items", "rows", "number", "topic_key"):
            value = getattr(self, name)
            if value:
                data[name] = value
        return data


@dataclass
class LessonPage:
    """Structured content of one textbook page."""

    page: int
    blocks: list[Block]
    lost_formulas: int = 0


def is_tamil(text: str) -> bool:
    """Return whether a text is mostly Tamil."""
    letters = sum(char.isalpha() for char in text) or 1
    return len(_TAMIL.findall(text)) / letters > 0.4


# --- character repair -------------------------------------------------------


_C = "[\u0b95-\u0bb9]"
_V = "[\u0bbe-\u0bcc]"


def repair_tamil(text: str) -> str:
    """Undo repeated and misplaced Tamil glyphs left by PDF extraction."""
    text = text.replace("\ufffd", "").replace("\x7f", "").replace("@", "")
    text = re.sub(r"[\x80-\x9f]", "", text)
    # The PDF font printed the tail of some vowel signs as a stray capital, as in "திணைD".
    text = re.sub(r"(?<=[\u0b80-\u0bff])[A-Z](?=[\u0b80-\u0bff])", "", text)
    text = re.sub(r"(?<=[\u0bbe-\u0bcc])[A-Z](?![A-Za-z\d])", "", text)
    text = re.sub(rf"\u0bcd{{2,}}({_C})(?:\1)?({_V}?)(?:\1\2)?", "\u0bcd\\1\\2", text)
    text = re.sub(r"([\u0bbe-\u0bcd])\1+", r"\1", text)
    text = re.sub(r"\u0bcd{2,}", "\u0bcd", text)
    # A line break inside a word: the next line starts with a sign or a dead consonant.
    text = re.sub(r"லல[ \t]*\n(?=\S)", "ல", text)
    text = re.sub(r"லல[ \t]*\n(?=\s)", "ல\n", text)
    text = re.sub(rf"(?<=[\u0b80-\u0bff])[ \t]*\n[ \t]*(?=[\u0bbe-\u0bcd])", "", text)
    text = re.sub(rf"(?<=[\u0b80-\u0bff])[ \t]*\n[ \t]*(?={_C}\u0bcd)", "", text)
    text = re.sub(r"(?<=[\u0b80-\u0bff])[ \t]*\n[ \t]*(?=[ளழணனற])", "", text)
    text = re.sub(r"([\u0bbe-\u0bcd])\1+", r"\1", text)
    return text


def repair_common(text: str) -> str:
    """Restore ligatures, soft hyphens, and split words in English text."""
    for ligature, plain in (("ﬃ", "ffi"), ("ﬄ", "ffl"), ("ﬀ", "ff"), ("ﬁ", "fi"), ("ﬂ", "fl")):
        text = text.replace(ligature, plain)
    text = re.sub("\u00ad\\s*\n\\s*", "", text).replace("\u00ad", "").replace("\u200b", "")
    text = re.sub(r"\bTh (?=[a-z])", "Th", text)
    text = re.sub(r"\b(\w*(?:ffi|ffl|fi|fl)|[Dd]iff|[Ee]ff) (?=[a-z]{2,})", r"\1", text)
    return text.replace("\u02da", "°").replace("º", "°")


def repair_science(text: str) -> str:
    """Restore powers of ten, unit powers, and chemical formula subscripts."""
    text = re.sub(
        r"(×\s*10)([–−-]\d{1,2}|[1-9]\d?)(?![\d.,])",
        lambda m: m.group(1) + m.group(2).translate(_SUPER),
        text,
    )
    text = re.sub(
        r"\b(ms|m s|cms|cm s|kg m|kgm|N m|Nm|J kg|Jkg|K|mol|s|m|cm|km h|g cm|gcm|kg|C)([–−-][1-3])\b",
        lambda m: m.group(1) + m.group(2).translate(_SUPER),
        text,
    )
    text = re.sub(
        r"(?<=\d)(\s?(?:mm|cm|m|km|dm))([23])\b",
        lambda m: m.group(1) + m.group(2).translate(_SUPER),
        text,
    )

    def subscript(match: re.Match[str]) -> str:
        token = match.group(0)
        if not any(char.isdigit() for char in token):
            return token
        elements = re.findall(r"[A-Z][a-z]?", token)
        if any(element not in _ELEMENTS for element in elements):
            return token
        if len(set(elements)) < 2 and token not in _DIATOMIC:
            return token
        return token.translate(_SUB)

    return _FORMULA.sub(subscript, text)


def repair_maths(text: str) -> str:
    """Restore set and angle symbols that were mapped to the wrong characters."""
    text = text.replace("È", "∪").replace("Ç", "∩").replace("Î", "∈").replace("Ð", "∠")
    text = re.sub(r"(?<=[\w)}\]])\s*!\s*(?=[A-Z]\b(?!['’]))", " ∈ ", text)
    text = re.sub(r"(?<=[\w)}\]])\s*\bg\s+(?=[A-Z]\b)", " ∉ ", text)
    text = re.sub(r"(?<=\d)g(?=[A-Z]\b)", " ∉ ", text)
    text = re.sub(r"(?m)^(\s*)`\s+(?=[A-Z(\d])", r"\1∴ ", text)
    return text


def _tag_verses(text: str) -> str:
    """Tag poem lines: the verse typeface leaves doubled pulli signs, body text does not."""
    lines = text.split("\n")
    verse = [
        "\u0bcd\u0bcd" in line and not re.search("\ufffd|\u0bc8\u0bc8|\u0bc6\u0bc6|\u0bc7\u0bc7", line)
        for line in lines
    ]
    for index in range(1, len(lines) - 1):
        if verse[index - 1] and verse[index + 1] and "\ufffd" not in lines[index]:
            verse[index] = True
    return "\n".join(line + _VERSE if flag else line for line, flag in zip(lines, verse))


# --- line handling ----------------------------------------------------------


def _norm(text: str) -> str:
    return re.sub(r"[^a-z0-9\u0b80-\u0bff]", "", text.lower())


def _similar(left: str, right: str) -> bool:
    a, b = _norm(left), _norm(right)
    return bool(a and b) and (a == b or SequenceMatcher(None, a, b).ratio() > 0.85)


def _strip_furniture(lines: list[str], page: int, chapter_title: str, *, maths: bool) -> list[str]:
    """Drop page numbers, running heads, and print marks."""
    kept = [line for line in lines if not _PRINT_MARK.search(line.strip())]
    head_title = re.sub(r"^\d+\.\s*", "", chapter_title)
    result: list[str] = []
    seen = 0
    for line in kept:
        text = line.strip()
        if seen < 4 and text:
            seen += 1
            plain = re.sub(r"^\d+\.\s*", "", text)
            if text in {str(page), "English", "UNIT", "Unit"} or _similar(plain, head_title):
                continue
            if maths and text == "9th Standard Mathematics":
                continue
        result.append(line)
    return [line for line in result if line.strip() not in {str(page)}]


def _is_fragment(line: str) -> bool:
    """Return whether a line is a loose piece of a formula."""
    text = line.strip()
    if not text:
        return False
    if re.search(r"[\uf8e6-\uf8fe\ufffd]", text):
        return True
    return len(text) <= 3 or (len(text) <= 9 and not re.search(r"[A-Za-z]{3}", text))


def _replace_lost_formulas(lines: list[str], *, maths: bool) -> tuple[list[str], int]:
    """Replace runs of scattered formula pieces with a single marker."""
    result: list[str] = []
    count = index = 0
    while index < len(lines):
        end = index
        weight = 0
        while end < len(lines) and (not lines[end].strip() or _is_fragment(lines[end])):
            if lines[end].strip() and not _MARKER.fullmatch(lines[end].strip() + " "):
                weight += 1
            end += 1
        run = [line.strip() for line in lines[index:end] if line.strip()]
        operators = sum(bool(re.search(r"[=+−×÷√<>≤≥∪∩()^`\uf8e6-\uf8fe]", piece)) for piece in run)
        digits = sum(piece.isdigit() for piece in run)
        if weight >= 4 and (operators >= 2 or (maths and operators + digits >= 3)):
            while run and _MARKER.fullmatch(run[0] + " "):
                result.append(run.pop(0))
            count += 1
            result.append(LOST_FORMULA)
            index = end
        else:
            result.append(lines[index])
            index += 1
    return result, count


def _find_headings(lines: list[str], topics: Iterable[Topic]) -> dict[int, tuple[int, Topic]]:
    """Map a line index to the number of lines its syllabus heading covers."""
    found: dict[int, tuple[int, Topic]] = {}
    for topic in topics:
        target = _norm(f"{topic.number or ''}{topic.title}")
        bare = _norm(topic.title)
        best: tuple[int, int] | None = None
        for start in range(len(lines)):
            if not lines[start].strip() or start in found:
                continue
            joined = ""
            used = 0
            for span in range(1, 7):
                if start + span > len(lines):
                    break
                piece = _norm(lines[start + span - 1])
                used += bool(piece)
                joined += piece
                if joined in (target, bare) and used:
                    best = (start, span)
                    break
                if len(joined) > len(target) + 2:
                    break
            if best:
                break
        if best:
            found[best[0]] = (best[1], topic)
    return found


def _looks_like_heading(line: str, previous: str, following: str, width: float) -> bool:
    text = line.strip()
    words = text.split()
    if not 1 <= len(words) <= 7 or len(text) > 48 or len(text) < 4:
        return False
    if not text[0].isupper() or _TERMINAL.search(text.rstrip(":-–")) or text[-1] in ",;=":
        return False
    if re.search(r"[=<>∪∩{}\d]", text):
        return False
    if words[-1].lower() in {"the", "a", "an", "of", "and", "in", "to", "is", "are", "by", "for", "with"}:
        return False
    if previous.strip() and not _TERMINAL.search(previous):
        return False
    after = following.strip()
    return len(after.split()) >= 3 and (after[0].isupper() or after[0] in "‘“")


def _join(parts: Sequence[str], vocabulary: frozenset[str]) -> str:
    """Join wrapped lines, keeping real hyphens and removing line-break hyphens.

    Lines tagged with ``_VERSE`` keep their line break, so poems stay in verse form.
    """
    text = ""
    short = False
    for raw in parts:
        part = raw.strip()
        if not part:
            continue
        if not text:
            text = part
        elif short:
            text += "\n" + part
        elif text.endswith("-") and part[0].islower():
            left = re.findall(r"([A-Za-z]+)-$", text)
            right = re.match(r"[A-Za-z]+", part)
            whole = (left[0] + right.group(0)).lower() if left and right else ""
            text = (text[:-1] if whole in vocabulary else text) + part
        else:
            text += " " + part
        short = raw.endswith(_VERSE)
    return re.sub(r"[ \t\u2002\u2003\u2009\u200a\u00a0]+", " ", text).strip()


def _vocabulary(pages: Iterable[str]) -> frozenset[str]:
    words: set[str] = set()
    for text in pages:
        words.update(word.lower() for word in re.findall(r"[A-Za-z]{4,}", text))
    return frozenset(words)


def _table(caption: str, lines: list[str]) -> tuple[Block | None, int]:
    """Rebuild a simple table whose cells were extracted one per line."""
    cells: list[str] = []
    for line in lines:
        text = line.strip()
        if not text or len(text) > 34 or _CAPTION.match(text) or re.match(r"^\d+\.\d+\s", text):
            break
        cells.append(text)
    first_number = next((i for i, cell in enumerate(cells) if re.fullmatch(r"[\d.,–−-]+", cell)), None)
    if not first_number or not 2 <= first_number <= 5:
        return None, 0
    body = []
    for cell in cells[first_number:]:
        if not re.fullmatch(r"[\d.,–−:/-]+|[A-Z][A-Za-z\d₀-₉]{0,11}", cell):
            break
        body.append(cell)
    usable = len(body) - len(body) % first_number
    if usable < first_number * 2:
        return None, 0
    rows = [cells[:first_number]]
    rows += [body[i : i + first_number] for i in range(0, usable, first_number)]
    return Block("table", text=caption, rows=rows), first_number + usable


# --- block building ---------------------------------------------------------


class _Builder:
    """Collect lines into blocks for one page."""

    def __init__(self, vocabulary: frozenset[str]) -> None:
        self.blocks: list[Block] = []
        self.vocabulary = vocabulary
        self.paragraph: list[str] = []
        self.item: list[str] | None = None
        self.marker = ""

    def flush(self) -> None:
        if self.item is not None:
            text = _join(self.item, self.vocabulary)
            if text:
                last = self.blocks[-1] if self.blocks else None
                entry = {"marker": self.marker, "text": text}
                if last is not None and last.type == "list":
                    last.items.append(entry)
                else:
                    self.blocks.append(Block("list", items=[entry]))
            self.item = None
        if self.paragraph:
            text = _join(self.paragraph, self.vocabulary)
            self.paragraph = []
            if text.strip(" .") and not re.fullmatch(r"(?:[\w′°()]{1,2}[ ,.]*){1,16}", text):
                kind = "formula" if text.strip(" .,") == LOST_FORMULA else "paragraph"
                self.blocks.append(Block(kind, text=text))

    def add(self, block: Block) -> None:
        self.flush()
        self.blocks.append(block)

    def start_item(self, marker: str, text: str) -> None:
        self.flush()
        self.marker = marker
        self.item = [text] if text else []

    def push(self, line: str) -> None:
        (self.item if self.item is not None else self.paragraph).append(line)

    @property
    def last_line(self) -> str:
        source = self.item if self.item is not None else self.paragraph
        return source[-1] if source else ""


def _short_run(lines: list[str], index: int, headings: dict[int, tuple[int, Topic]]) -> int:
    """Count consecutive short, unpunctuated lines starting at ``index``."""
    end = index
    while end < len(lines):
        text = lines[end].strip()
        if (
            not text
            or end in headings
            or _LABEL.match(text)
            or _SECTION.match(text)
            or _CAPTION.match(text)
            or _NUMBERED.match(text)
            or "=" in text
            or len(text) > 26
            or len(text.split()) > 4
            or _TERMINAL.search(text)
            or _GLYPH_BULLET.match(text)
            or _MARKER.match(text)
            or LOST_FORMULA in text
        ):
            break
        end += 1
    return end - index


def _build_page(
    raw: str,
    page: int,
    *,
    chapter_title: str,
    topics: list[Topic],
    subject: str,
    vocabulary: frozenset[str],
) -> LessonPage:
    tamil = is_tamil(raw)
    maths = subject == "Mathematics"
    text = _BARE_BULLET.sub("•\n", raw.replace("\r\n", "\n"))
    text = re.sub(r"[\x00-\x08\x0b-\x1f]", "", text)
    text = repair_tamil(_tag_verses(text)) if tamil else repair_common(text)
    if maths:
        text = repair_maths(text)
    elif not tamil:
        text = repair_science(text)
    lines = _strip_furniture(text.split("\n"), page, chapter_title, maths=maths)
    lines = [piece for line in lines for piece in _INLINE_MARKER.split(line)]
    lines, lost = _replace_lost_formulas(lines, maths=maths) if maths or subject == "Science" else (lines, 0)
    if not maths:
        lines = [line for line in lines if line.strip()]
    headings = _find_headings(lines, topics)
    lengths = sorted(len(line.strip()) for line in lines if len(line.strip()) >= 20)
    width = lengths[int(len(lengths) * 0.8)] if lengths else 40
    builder = _Builder(vocabulary)
    placed = {id(topic) for _, topic in headings.values()}
    for topic in topics:
        if id(topic) not in placed:
            builder.add(Block("heading", text=topic.title, number=topic.number, topic_key=topic.key))
    index = 0
    while index < len(lines):
        line = lines[index]
        stripped = line.strip()
        previous = builder.last_line
        following = next((item for item in lines[index + 1 :] if item.strip()), "")
        if index in headings:
            span, topic = headings[index]
            builder.add(Block("heading", text=topic.title, number=topic.number, topic_key=topic.key))
            index += span
            continue
        if not stripped:
            if maths and builder.last_line and not builder.last_line.rstrip().endswith((",", "-")):
                builder.flush()
            index += 1
            continue
        bullet = _GLYPH_BULLET.match(line)
        if not bullet and maths:
            bullet = re.match(r"^\s*(?:z|Â)(?:\s+(?=[A-Z‘“(])|\s*$)", line)
        if bullet:
            builder.start_item("•", line[bullet.end() :])
            index += 1
            continue
        numbered = _NUMBERED.match(stripped)
        if numbered and (not previous or _TERMINAL.search(previous) or len(previous.strip()) < width * 0.7):
            parts = [numbered.group(2)]
            upcoming = [item.strip() for item in lines[index + 1 : index + 4] if item.strip()]
            while (
                upcoming
                and len(upcoming) > 1
                and len(upcoming[0].split()) <= 4
                and len(upcoming[0]) < width * 0.6
                and not _TERMINAL.search(upcoming[0])
                and not _LABEL.match(upcoming[0])
                and not _NUMBERED.match(upcoming[0])
                and (upcoming[0][0].islower() or parts[-1].split()[-1].lower() in {"and", "of", "the", "in", "for", "to", "–", "-"} or len(parts[-1]) > width * 0.7)
                and upcoming[1][0].isupper()
                and len(parts) < 3
            ):
                parts.append(upcoming.pop(0))
                index += 1
            builder.add(Block("heading", text=_join(parts, vocabulary), number=numbered.group(1)))
            index += 1
            continue
        marker = _MARKER.match(line)
        last_block = builder.blocks[-1] if builder.blocks else None
        if re.fullmatch(r"\(\d\)", stripped) and last_block and last_block.type == "equation" and not previous:
            last_block.items[-1]["text"] += f"   {stripped}"
            index += 1
            continue
        if marker and not _SECTION.match(stripped):
            builder.start_item(marker.group(1), line[marker.end() :])
            index += 1
            continue
        if _SECTION.match(stripped) and (not previous or _TERMINAL.search(previous) or stripped.isupper()):
            builder.add(Block("subheading", text=_join([stripped], vocabulary)))
            index += 1
            continue
        if tamil and _TAMIL_SECTION.match(stripped):
            builder.add(Block("subheading", text=_join([stripped], vocabulary)))
            index += 1
            continue
        if _LABEL.match(stripped):
            builder.add(Block("label", text=_join([stripped.rstrip(":")], vocabulary)))
            index += 1
            continue
        if _CAPTION.match(stripped) and (not previous or _TERMINAL.search(previous) or len(previous) < width * 0.7):
            caption = [stripped]
            if (
                len(stripped) >= width * 0.75
                and following
                and index + 1 not in headings
                and len(following.strip()) < width * 0.7
                and not _NUMBERED.match(following.strip())
                and not _TERMINAL.search(stripped)
            ):
                caption.append(following)
                index += 1
            caption_text = _join(caption, vocabulary)
            table, used = (None, 0)
            if caption_text.startswith("Table"):
                table, used = _table(caption_text, lines[index + 1 :])
            builder.add(table or Block("caption", text=caption_text))
            index += 1 + used
            continue
        run = _short_run(lines, index, headings)
        if run >= 3 and (not previous or _TERMINAL.search(previous) or len(previous) < width * 0.6) and not tamil:
            group = [item.strip() for item in lines[index : index + run]]
            lower = sum(item[0].islower() for item in group[1:])
            if lower <= len(group) * 0.3:
                names = [item for item in group if len(item) > 2 and re.search(r"[A-Za-z]{3}", item)]
                if names:
                    builder.add(Block("labels", items=[{"text": name} for name in names]))
                else:
                    builder.flush()
                index += run
                continue
        if not tamil and subject in {"Science", "Mathematics"} and _EQUATION.match(stripped):
            head = stripped.split("=")[0].split()
            if len(head) <= 6 and not re.search(r"\b(?:is|are|we|that|where|if|so|the)\b", stripped.split("=")[0].lower()):
                lead = ""
                if stripped[0] in "=∴⇒" and builder.paragraph and not _TERMINAL.search(previous) and len(previous.split()) <= 8:
                    lead = builder.paragraph.pop().strip() + " "
                builder.flush()
                last_block = builder.blocks[-1] if builder.blocks else None
                entry = {"text": _join([lead + stripped], vocabulary)}
                if last_block is not None and last_block.type == "equation":
                    last_block.items.append(entry)
                else:
                    builder.blocks.append(Block("equation", items=[entry]))
                index += 1
                continue
        last_block = builder.blocks[-1] if builder.blocks else None
        if (
            not previous
            and last_block is not None
            and last_block.type == "equation"
            and len(stripped.split()) <= 4
            and len(stripped) < 30
            and not _TERMINAL.search(stripped)
            and (_EQUATION.match(following.strip()) or _is_fragment(following) or not stripped[0].isupper())
        ):
            last_block.items.append({"text": _join([stripped], vocabulary)})
            index += 1
            continue
        if not tamil and _looks_like_heading(stripped, previous, following, width):
            builder.add(Block("subheading", text=_join([stripped.rstrip(" -–:")], vocabulary)))
            index += 1
            continue
        if previous and _TERMINAL.search(previous) and (
            len(previous.strip()) < width * 0.82 or re.match(r"^[\t\u2002\u2003 ]{2,}", line)
        ):
            if builder.item is None or stripped[0].isupper():
                builder.flush()
        elif previous and builder.item is None and _TERMINAL.search(previous) and _DEFINITION.match(stripped):
            builder.flush()
        builder.push(line)
        index += 1
    builder.flush()
    return LessonPage(page=page, blocks=builder.blocks, lost_formulas=lost)


def build_lesson(
    pages: Sequence[tuple[int, str]],
    *,
    chapter_title: str,
    subject: str,
    topics: Sequence[Topic] = (),
) -> list[LessonPage]:
    """Return structured pages for a chapter in reading order."""
    vocabulary = _vocabulary(text for _, text in pages)
    return [
        _build_page(
            text,
            page,
            chapter_title=chapter_title,
            topics=[topic for topic in topics if topic.page == page],
            subject=subject,
            vocabulary=vocabulary,
        )
        for page, text in pages
    ]


def plain_text(blocks: Iterable[Block]) -> str:
    """Return the readable text of lesson blocks, for search and quotations."""
    parts: list[str] = []
    for block in blocks:
        if block.type in {"labels"}:
            continue
        if block.text:
            parts.append(f"{block.number} {block.text}" if block.number else block.text)
        parts.extend(f"{item.get('marker', '')} {item['text']}".strip() for item in block.items)
        parts.extend(" | ".join(row) for row in block.rows)
    return "\n".join(parts)
