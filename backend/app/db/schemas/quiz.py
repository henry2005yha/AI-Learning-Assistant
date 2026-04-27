from pydantic import BaseModel

class QuestionCreate(BaseModel):
    question_text: str
    question_type: str
    correct_answer: str
    topic: str