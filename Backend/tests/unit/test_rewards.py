"""Reward milestone tests; current compute rule unlocks at 1, 5, and 10 lessons."""

import asyncio
from datetime import datetime, timezone
from uuid import uuid4

from app.models.student_reward import StudentReward
from app.services import learning_service


class RewardSession:
    def __init__(self) -> None:
        self.records: list[StudentReward] = []
        self.commits = 0

    def add(self, reward: StudentReward) -> None:
        reward.id = reward.id or uuid4()
        reward.unlocked_at = reward.unlocked_at or datetime.now(timezone.utc)
        self.records.append(reward)

    async def commit(self) -> None:
        self.commits += 1


def test_rewards_unlock_at_five_published_lesson_completions(monkeypatch) -> None:
    """The documented rule grants first_lesson at 1, five_lessons at 5, ten_lessons at 10."""
    session = RewardSession()
    user_id = uuid4()
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_completion_count",
        lambda db, uid: asyncio.sleep(0, result=5 if uid == user_id else 0),
    )
    monkeypatch.setattr(
        learning_service.learning_repository,
        "find_reward",
        lambda db, uid, key: asyncio.sleep(0, result=None),
    )
    monkeypatch.setattr(
        learning_service.learning_repository,
        "get_student_rewards",
        lambda db, uid: asyncio.sleep(0, result=db.records if uid == user_id else []),
    )

    rewards = asyncio.run(learning_service.get_rewards(session, user_id))

    reward_keys = {reward.reward_key for reward in rewards}
    assert reward_keys == {"first_lesson", "five_lessons"}
    assert all(reward.user_id == user_id for reward in session.records)
    assert session.commits == 1
