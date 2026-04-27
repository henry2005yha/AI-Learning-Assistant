from sqlalchemy import Column, Integer, String, Float, TIMESTAMP, ForeignKey
from sqlalchemy.sql import func
from app.db.models.base import Base

class WeakTopic(Base):
    __tablename__ = "weak_topics"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic = Column(String(100))
    accuracy_percentage = Column(Float)
    last_updated = Column(TIMESTAMP, server_default=func.now())