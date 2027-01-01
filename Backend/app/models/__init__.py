"""Database model package and Alembic metadata registration."""

from app.models.admin_audit_log import AdminAuditLog
from app.models.ai_feedback import AIFeedback
from app.models.ai_usage_log import AIUsageLog
from app.models.chat_message import ChatMessage
from app.models.chapter import Chapter
from app.models.citation import Citation
from app.models.conversation import Conversation
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.document_page import DocumentPage
from app.models.explorers_state import ExplorersState
from app.models.ingestion_job import IngestionJob
from app.models.lesson_completion import LessonCompletion
from app.models.outbox_event import OutboxEvent
from app.models.scholar_chapter_status import ScholarChapterStatus
from app.models.scholar_completion import ScholarCompletion
from app.models.scholar_exam_session import ScholarExamSession
from app.models.scholar_note import ScholarNote
from app.models.scholar_state import ScholarState
from app.models.scholar_task import ScholarTask
from app.models.syllabus import Syllabus
from app.models.student_profile import StudentProfile
from app.models.student_reward import StudentReward
from app.models.quiz_attempt import QuizAttempt
from app.models.subject import Subject
from app.models.topic import Topic
from app.models.user import User

__all__ = [
	"AdminAuditLog",
	"AIFeedback",
	"AIUsageLog",
	"ChatMessage",
	"Chapter",
	"Citation",
	"Conversation",
	"Document",
	"DocumentChunk",
	"DocumentPage",
	"ExplorersState",
	"IngestionJob",
	"LessonCompletion",
	"OutboxEvent",
	"ScholarChapterStatus",
	"ScholarCompletion",
	"ScholarExamSession",
	"ScholarNote",
	"ScholarState",
	"ScholarTask",
	"Syllabus",
	"StudentProfile",
	"StudentReward",
	"QuizAttempt",
	"Subject",
	"Topic",
	"User",
]
