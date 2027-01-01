"""Read the Class 9 syllabus, lessons, and question bank from the content files.

Nothing here touches the database. The files under ``app/content/class_09`` are copied
from the textbook dataset by ``scripts/build_class09_content.py``.
"""

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.services.textbook_text import LessonPage, Topic, build_lesson

CONTENT = Path(__file__).resolve().parents[1] / "content" / "class_09"


@dataclass(frozen=True)
class ContentTopic:
    """A syllabus topic and the textbook page it starts on."""

    key: str
    title: str
    number: str | None
    page: int | None


@dataclass(frozen=True)
class ContentChapter:
    """A textbook chapter."""

    key: str
    title: str
    subject_key: str
    subject_name: str
    number: int | None
    section: str | None
    branch: str | None
    theme: str | None
    page_start: int
    page_end: int
    topics: tuple[ContentTopic, ...]


@dataclass(frozen=True)
class ContentSubject:
    """A subject and its chapters in book order."""

    key: str
    name: str
    chapters: tuple[ContentChapter, ...]


@dataclass(frozen=True)
class Syllabus:
    """The Class 9 syllabus for one board."""

    title: str
    class_code: str
    board: str
    subjects: tuple[ContentSubject, ...]


@lru_cache(maxsize=1)
def load_syllabus() -> Syllabus:
    """Return the syllabus described by ``index.json``."""
    data = json.loads((CONTENT / "index.json").read_text(encoding="utf-8"))
    subjects = []
    for subject in data["subjects"]:
        chapters = tuple(
            ContentChapter(
                key=item["key"],
                title=item["title"],
                subject_key=subject["key"],
                subject_name=subject["name"],
                number=item.get("number"),
                section=item.get("section"),
                branch=item.get("branch"),
                theme=item.get("theme"),
                page_start=item["page_start"],
                page_end=item["page_end"],
                topics=tuple(
                    ContentTopic(f"{item['key']}-t{index}", topic["title"], topic.get("number"), topic.get("page"))
                    for index, topic in enumerate(item["topics"], start=1)
                ),
            )
            for item in subject["chapters"]
        )
        subjects.append(ContentSubject(key=subject["key"], name=subject["name"], chapters=chapters))
    return Syllabus(data["title"], data["class_code"], data["board"], tuple(subjects))


@lru_cache(maxsize=1)
def chapters_by_key() -> dict[str, ContentChapter]:
    """Return every chapter indexed by its key."""
    return {chapter.key: chapter for subject in load_syllabus().subjects for chapter in subject.chapters}


def load_raw_pages(chapter: ContentChapter) -> list[tuple[int, str]]:
    """Return the dataset text of a chapter, page by page."""
    rows = json.loads((CONTENT / "pages" / f"{chapter.key}.json").read_text(encoding="utf-8"))
    return [(row["page"], row["text"]) for row in rows]


@lru_cache(maxsize=128)
def load_lesson(key: str) -> tuple[LessonPage, ...]:
    """Return a chapter as structured lesson pages."""
    chapter = chapters_by_key()[key]
    topics = [Topic(topic.title, topic.number, topic.page, topic.key) for topic in chapter.topics]
    pages = load_raw_pages(chapter)
    return tuple(
        build_lesson(pages, chapter_title=chapter.title, subject=chapter.subject_name, topics=topics)
    )


@lru_cache(maxsize=128)
def load_questions(key: str) -> tuple[dict[str, Any], ...]:
    """Return a chapter's question bank, including answer keys."""
    path = CONTENT / "questions" / f"{key}.json"
    if not path.exists():
        return ()
    title = chapters_by_key()[key].title
    return tuple(
        {**item, "id": f"{key}:{item['id']}", "marks": item.get("marks", 1), "chapter_key": key, "chapter_title": title}
        for item in json.loads(path.read_text(encoding="utf-8"))
    )


def find_question(question_id: str) -> dict[str, Any] | None:
    """Return one question by id, or nothing when it was removed from the files."""
    key = question_id.split(":", 1)[0]
    if key not in chapters_by_key():
        return None
    return next((item for item in load_questions(key) if item["id"] == question_id), None)
