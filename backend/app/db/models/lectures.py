from sqlalchemy import Column, Integer, String, Text, TIMESTAMP, ForeignKey
from sqlalchemy.sql import func
from app.db.models.base import Base

class Lecture(Base):
    __tablename__ = "lectures"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255))
    file_path = Column(Text)
    extracted_text = Column(Text, nullable=True)
    uploaded_at = Column(TIMESTAMP, server_default=func.now())