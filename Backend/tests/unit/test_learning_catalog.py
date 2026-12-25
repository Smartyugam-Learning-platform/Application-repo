"""Learning catalog tests for requested class filtering and published-only visibility."""

import asyncio
from uuid import uuid4

from app.models.syllabus import Syllabus
from app.services.learning_service import get_class_catalog


class FakeScalars:
    def __init__(self, values: list[object]) -> None:
        self.values = values

    def unique(self) -> "FakeScalars":
        return self

    def all(self) -> list[object]:
        return self.values


class FakeResult:
    def __init__(self, values: list[object]) -> None:
        self.values = values

    def scalars(self) -> FakeScalars:
        return FakeScalars(self.values)

    def all(self) -> list[object]:
        return self.values


class CatalogSession:
    def __init__(self, syllabi: list[Syllabus]) -> None:
        self.syllabi = syllabi
        self.statements: list[object] = []

    async def execute(self, statement: object) -> FakeResult:
        self.statements.append(statement)
        if len(self.statements) == 1:
            compiled = statement.compile()
            query = str(compiled)
            assert "syllabi.published IS true" in query
            assert requested_class_code in compiled.params.values()
            return FakeResult(
                [
                    syllabus
                    for syllabus in self.syllabi
                    if syllabus.class_code == requested_class_code and syllabus.published
                ]
            )
        return FakeResult([])


requested_class_code = "class-03"


def test_catalog_only_returns_published_syllabi_for_requested_class_code() -> None:
    published = Syllabus(
        id=uuid4(),
        owner_id=uuid4(),
        title="Class 3 Mathematics",
        course_code="MATH-03",
        class_code=requested_class_code,
        published=True,
        subjects=[],
    )
    unpublished = Syllabus(
        id=uuid4(),
        owner_id=uuid4(),
        title="Unpublished Class 3 Science",
        course_code="SCI-03",
        class_code=requested_class_code,
        published=False,
        subjects=[],
    )
    other_class = Syllabus(
        id=uuid4(),
        owner_id=uuid4(),
        title="Published Class 4 Mathematics",
        course_code="MATH-04",
        class_code="class-04",
        published=True,
        subjects=[],
    )
    session = CatalogSession([published, unpublished, other_class])

    catalog = asyncio.run(get_class_catalog(session, requested_class_code))

    assert catalog.class_code == requested_class_code
    assert [syllabus.id for syllabus in catalog.syllabi] == [published.id]
    assert all(syllabus.published for syllabus in catalog.syllabi)
