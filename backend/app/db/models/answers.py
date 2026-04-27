from sqlalchemy import Column, Integer, Text, Boolean, ForeignKey
from app.db.models.base import Base

class Answer(Base):
    __tablename__ = "answers"

    id = Column(Integer, primary_key=True)
    question_id = Column(Integer, ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    attempt_id = Column(Integer, ForeignKey("quiz_attempts.id", ondelete="CASCADE"), nullable=False)
    selected_answer = Column(Text)
    is_correct = Column(Boolean)