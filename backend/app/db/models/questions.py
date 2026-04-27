from sqlalchemy import Column, Integer, String, Text, ForeignKey
from app.db.models.base import Base

class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(50))
    correct_answer = Column(Text)
    topic = Column(String(100))