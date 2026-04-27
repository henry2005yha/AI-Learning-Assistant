import os
import shutil
import uuid
import random
import httpx
from collections import defaultdict

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    Request,
    BackgroundTasks,
)
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from app.db.database import get_db
from app.db.models.lectures import Lecture
from app.services.pdf_service import extract_text_from_pdf
from app.services.processing_service import process_lecture_ai
from app.core.security import ACCESS_TOKEN_EXPIRE_MINUTES
from jose import jwt, JWTError
from app.core.config import SECRET_KEY, ALGORITHM, OPENROUTER_API_KEY
from pathlib import Path

router = APIRouter(prefix="/lectures", tags=["Lectures"])

BASE_DIR = Path(__file__).resolve().parents[3]
UPLOADS_DIR = BASE_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


# ── Helpers ────────────────────────────────────────────────────────────────
def get_current_user_id(request: Request) -> int:
    """Extract user_id from the HttpOnly access_token cookie."""
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        return int(user_id)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


# ── Schemas ────────────────────────────────────────────────────────────────
class LectureResponse(BaseModel):
    id: int
    title: str
    file_path: str
    extracted_text: str
    uploaded_at: Optional[str] = None
    # Quiz progress fields
    has_quiz: bool = False
    quiz_attempted: bool = False
    latest_score_percentage: Optional[int] = None

    class Config:
        from_attributes = True


class SummaryResponse(BaseModel):
    id: int
    lecture_id: int
    summary_text: str

    class Config:
        from_attributes = True


class OptionResponse(BaseModel):
    id: int
    option_text: str
    is_correct: bool

    class Config:
        from_attributes = True


class QuestionResponse(BaseModel):
    id: int
    question_text: str
    question_type: str
    topic: Optional[str] = None
    options: list[OptionResponse]

    class Config:
        from_attributes = True


class QuizResponse(BaseModel):
    id: int
    lecture_id: int
    title: str
    questions: list[QuestionResponse]

    class Config:
        from_attributes = True


class AnswerSubmission(BaseModel):
    question_id: int
    selected_option_id: int


class QuizSubmitRequest(BaseModel):
    answers: List[AnswerSubmission]


class QuizSubmitResponse(BaseModel):
    attempt_id: int
    score: int
    total_questions: int
    score_percentage: int


class WeakTopicResponse(BaseModel):
    id: int
    topic: str
    accuracy_percentage: float
    last_updated: Optional[str] = None

    class Config:
        from_attributes = True


class StatsResponse(BaseModel):
    total_lectures: int
    total_quizzes_taken: int
    average_score: float


class DailyTipResponse(BaseModel):
    tip: str
    lecture_title: str
    tip_type: str  # "daily_tip" | "trend" | "insight"


# ── Routes ────────────────────────────────────────────────────────────────
@router.post("/upload", response_model=LectureResponse)
async def upload_lecture(
    request: Request,
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Accept a PDF upload, save it to ./uploads, extract its text via
    pdfplumber, persist a Lecture record, and return the result.
    """
    # 1. Auth ----------------------------------------------------------------
    user_id = get_current_user_id(request)

    # 2. Validate file type --------------------------------------------------
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    # 3. Save file to ./uploads with a unique name --------------------------
    unique_name = f"{uuid.uuid4().hex}_{file.filename}"
    dest_path = os.path.join(UPLOADS_DIR, unique_name)

    try:
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {exc}")
    finally:
        await file.close()

    # 4. Extract text --------------------------------------------------------
    try:
        extracted_text = extract_text_from_pdf(dest_path)
    except Exception as exc:
        if os.path.exists(dest_path):
            os.remove(dest_path)
        raise HTTPException(status_code=422, detail=f"PDF processing failed: {exc}")

    # 5. Persist to database -------------------------------------------------
    lecture = Lecture(
        user_id=user_id,
        title=title,
        file_path=unique_name,
        extracted_text=extracted_text,
    )
    db.add(lecture)
    db.commit()
    db.refresh(lecture)

    # 6. Kick off background AI Processing (Summaries & Questions) -----------
    background_tasks.add_task(process_lecture_ai, lecture.id, extracted_text)

    return LectureResponse(
        id=lecture.id,
        title=lecture.title,
        file_path=lecture.file_path,
        extracted_text=extracted_text,
        uploaded_at=lecture.uploaded_at.isoformat() if lecture.uploaded_at else None,
    )


@router.get("/daily-tip", response_model=DailyTipResponse)
async def get_daily_tip(request: Request, db: Session = Depends(get_db)):
    """
    Pick a random lecture for this user and ask OpenRouter to generate
    a short daily study tip or trend related to the lecture topic.
    """
    user_id = get_current_user_id(request)

    lectures_list = db.query(Lecture).filter(Lecture.user_id == user_id).all()

    if not lectures_list:
        return DailyTipResponse(
            tip="Upload your first lecture PDF to get personalized daily study tips!",
            lecture_title="Getting Started",
            tip_type="insight",
        )

    # Pick a random lecture
    lecture = random.choice(lectures_list)

    # Take up to 600 chars of extracted text as context
    context_snippet = (lecture.extracted_text or "")[:600].strip()

    # Randomly choose tip style for variety
    tip_styles = [
        ("daily_tip", "a practical study tip"),
        ("trend", "an interesting real-world trend or application"),
        ("insight", "a motivational insight or fun fact"),
    ]
    tip_type, style_desc = random.choice(tip_styles)

    system_prompt = (
        "You are an encouraging educational assistant. "
        "Generate exactly ONE short, engaging sentence (max 25 words) for a student dashboard banner. "
        "The message must be directly relevant to the lecture topic provided. "
        "Do NOT use bullet points, headers, or markdown. "
        "Output only the single sentence — nothing else."
    )

    user_prompt = (
        f"Lecture: '{lecture.title}'\n"
        f"Context snippet: {context_snippet}\n\n"
        f"Write {style_desc} related to this lecture topic. One sentence, max 25 words."
    )

    if not OPENROUTER_API_KEY or OPENROUTER_API_KEY == "your_openrouter_api_key_here":
        return DailyTipResponse(
            tip=f"Keep studying '{lecture.title}' — every revision session brings mastery closer!",
            lecture_title=lecture.title,
            tip_type=tip_type,
        )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                    "Content-Type": "application/json",
                    # "HTTP-Referer": "http://localhost:5173",
                    # "X-Title": "AI Learning Assistant",
                },
                json={
                    "model": "openai/gpt-3.5-turbo",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "max_tokens": 60,
                    "temperature": 0.85,
                },
            )
            data = response.json()
            tip_text = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
                .strip()
                .strip('"')
            )
            if not tip_text:
                raise ValueError("Empty tip returned")
            return DailyTipResponse(
                tip=tip_text,
                lecture_title=lecture.title,
                tip_type=tip_type,
            )
    except Exception:
        return DailyTipResponse(
            tip=f"Revisit '{lecture.title}' today — spaced repetition dramatically boosts long-term retention!",
            lecture_title=lecture.title,
            tip_type=tip_type,
        )


@router.get("/weak-topics", response_model=list[WeakTopicResponse])
def get_weak_topics(request: Request, db: Session = Depends(get_db)):
    """Return all weak topics for the authenticated user."""
    from app.db.models.weak_topics import WeakTopic

    user_id = get_current_user_id(request)
    topics = (
        db.query(WeakTopic)
        .filter(WeakTopic.user_id == user_id)
        .order_by(WeakTopic.accuracy_percentage.asc())
        .all()
    )
    return [
        WeakTopicResponse(
            id=t.id,
            topic=t.topic,
            accuracy_percentage=t.accuracy_percentage,
            last_updated=t.last_updated.isoformat() if t.last_updated else None,
        )
        for t in topics
    ]


@router.get("/stats", response_model=StatsResponse)
def get_stats(request: Request, db: Session = Depends(get_db)):
    """Return summary stats for the dashboard."""
    from app.db.models.quiz_attempts import QuizAttempt

    user_id = get_current_user_id(request)

    total_lectures = db.query(Lecture).filter(Lecture.user_id == user_id).count()

    attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == user_id).all()
    total_quizzes_taken = len(attempts)
    if total_quizzes_taken > 0:
        avg = (
            sum(
                (a.score / a.total_questions * 100)
                for a in attempts
                if a.total_questions and a.total_questions > 0
            )
            / total_quizzes_taken
        )
    else:
        avg = 0.0

    return StatsResponse(
        total_lectures=total_lectures,
        total_quizzes_taken=total_quizzes_taken,
        average_score=round(avg, 1),
    )


@router.get("/", response_model=list[LectureResponse])
def list_lectures(
    request: Request,
    db: Session = Depends(get_db),
):
    """Return all lectures belonging to the authenticated user, with latest quiz score."""
    from app.db.models.quizzes import Quiz
    from app.db.models.quiz_attempts import QuizAttempt
    from sqlalchemy import func as sqlfunc

    user_id = get_current_user_id(request)
    lectures = (
        db.query(Lecture)
        .filter(Lecture.user_id == user_id)
        .order_by(Lecture.uploaded_at.desc())
        .all()
    )

    # Build a lookup: lecture_id -> latest QuizAttempt (for this user)
    # Step 1: find all quiz ids that belong to these lectures
    lecture_ids = [lec.id for lec in lectures]
    quizzes = db.query(Quiz).filter(Quiz.lecture_id.in_(lecture_ids)).all()
    quiz_by_lecture: dict[int, int] = {
        q.lecture_id: q.id for q in quizzes
    }  # lecture_id -> quiz_id
    quiz_ids = list(quiz_by_lecture.values())

    # Step 2: for each quiz, find the latest attempt by this user
    latest_attempts: dict[int, QuizAttempt] = {}  # quiz_id -> latest attempt
    if quiz_ids:
        # Subquery: max attempt id per quiz for this user
        subq = (
            db.query(QuizAttempt.quiz_id, sqlfunc.max(QuizAttempt.id).label("max_id"))
            .filter(QuizAttempt.user_id == user_id, QuizAttempt.quiz_id.in_(quiz_ids))
            .group_by(QuizAttempt.quiz_id)
            .subquery()
        )
        attempts = (
            db.query(QuizAttempt).join(subq, QuizAttempt.id == subq.c.max_id).all()
        )
        latest_attempts = {a.quiz_id: a for a in attempts}

    results = []
    for lec in lectures:
        quiz_id = quiz_by_lecture.get(lec.id)
        has_quiz = quiz_id is not None
        attempt = latest_attempts.get(quiz_id) if quiz_id else None
        quiz_attempted = attempt is not None
        score_pct: Optional[int] = None
        if attempt and attempt.total_questions and attempt.total_questions > 0:
            score_pct = round(attempt.score / attempt.total_questions * 100)

        results.append(
            LectureResponse(
                id=lec.id,
                title=lec.title,
                file_path=lec.file_path,
                extracted_text=lec.extracted_text or "",
                uploaded_at=lec.uploaded_at.isoformat() if lec.uploaded_at else None,
                has_quiz=has_quiz,
                quiz_attempted=quiz_attempted,
                latest_score_percentage=score_pct,
            )
        )

    return results


@router.get("/{lecture_id}", response_model=LectureResponse)
def get_lecture(
    lecture_id: int,
    request: Request,
    db: Session = Depends(get_db),
):
    """Return a single lecture (must belong to the authenticated user)."""
    user_id = get_current_user_id(request)
    lecture = (
        db.query(Lecture)
        .filter(Lecture.id == lecture_id, Lecture.user_id == user_id)
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found")
    return LectureResponse(
        id=lecture.id,
        title=lecture.title,
        file_path=lecture.file_path,
        extracted_text=lecture.extracted_text or "",
        uploaded_at=lecture.uploaded_at.isoformat() if lecture.uploaded_at else None,
    )


@router.get("/{lecture_id}/summary", response_model=SummaryResponse)
def get_lecture_summary(
    lecture_id: int,
    request: Request,
    db: Session = Depends(get_db),
):
    """Return the summary for a single lecture."""
    from app.db.models.summaries import Summary

    user_id = get_current_user_id(request)
    lecture = (
        db.query(Lecture)
        .filter(Lecture.id == lecture_id, Lecture.user_id == user_id)
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found")

    summary = db.query(Summary).filter(Summary.lecture_id == lecture_id).first()
    if not summary:
        raise HTTPException(status_code=404, detail="Summary not yet generated")

    return SummaryResponse(
        id=summary.id, lecture_id=summary.lecture_id, summary_text=summary.summary_text
    )


@router.get("/{lecture_id}/quiz", response_model=QuizResponse)
def get_lecture_quiz(lecture_id: int, request: Request, db: Session = Depends(get_db)):
    from app.db.models.quizzes import Quiz
    from app.db.models.questions import Question
    from app.db.models.options import Option

    user_id = get_current_user_id(request)
    lecture = (
        db.query(Lecture)
        .filter(Lecture.id == lecture_id, Lecture.user_id == user_id)
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found")

    quiz = db.query(Quiz).filter(Quiz.lecture_id == lecture_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not yet generated")

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).all()
    questions_data = []
    for q in questions:
        ops = db.query(Option).filter(Option.question_id == q.id).all()
        questions_data.append(
            QuestionResponse(
                id=q.id,
                question_text=q.question_text,
                question_type=q.question_type or "multiple-choice",
                topic=q.topic,
                options=[
                    OptionResponse(
                        id=o.id, option_text=o.option_text, is_correct=o.is_correct
                    )
                    for o in ops
                ],
            )
        )

    return QuizResponse(
        id=quiz.id,
        lecture_id=quiz.lecture_id,
        title=quiz.title,
        questions=questions_data,
    )


@router.post("/{lecture_id}/quiz/submit", response_model=QuizSubmitResponse)
def submit_quiz(
    lecture_id: int,
    request: Request,
    body: QuizSubmitRequest,
    db: Session = Depends(get_db),
):
    """
    Submit quiz answers, persist attempt + per-answer records,
    and recompute weak topics for the user.
    """
    from app.db.models.quizzes import Quiz
    from app.db.models.questions import Question
    from app.db.models.options import Option
    from app.db.models.quiz_attempts import QuizAttempt
    from app.db.models.answers import Answer
    from app.db.models.weak_topics import WeakTopic
    from sqlalchemy import func as sqlfunc

    user_id = get_current_user_id(request)

    # Verify lecture ownership
    lecture = (
        db.query(Lecture)
        .filter(Lecture.id == lecture_id, Lecture.user_id == user_id)
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=404, detail="Lecture not found")

    quiz = db.query(Quiz).filter(Quiz.lecture_id == lecture_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    # Build a lookup: option_id -> Option
    submitted_option_ids = [a.selected_option_id for a in body.answers]
    options_map = {
        o.id: o
        for o in db.query(Option).filter(Option.id.in_(submitted_option_ids)).all()
    }

    # Build question lookup for topic info
    question_ids = [a.question_id for a in body.answers]
    questions_map = {
        q.id: q for q in db.query(Question).filter(Question.id.in_(question_ids)).all()
    }

    # Grade answers
    score = 0
    total = len(body.answers)
    answer_records = []

    for submission in body.answers:
        selected_option = options_map.get(submission.selected_option_id)
        correct = selected_option.is_correct if selected_option else False
        if correct:
            score += 1
        answer_records.append(
            {
                "question_id": submission.question_id,
                "selected_answer": (
                    selected_option.option_text if selected_option else ""
                ),
                "is_correct": correct,
            }
        )

    # Persist QuizAttempt
    attempt = QuizAttempt(
        quiz_id=quiz.id,
        user_id=user_id,
        score=score,
        total_questions=total,
    )
    db.add(attempt)
    db.flush()

    # Persist per-answer records
    for ar in answer_records:
        db.add(
            Answer(
                question_id=ar["question_id"],
                attempt_id=attempt.id,
                selected_answer=ar["selected_answer"],
                is_correct=ar["is_correct"],
            )
        )

    db.flush()

    # ── Recompute Weak Topics ──────────────────────────────────────────────
    # Collect all answers for this user across all quizzes
    all_user_answers = (
        db.query(Answer, Question)
        .join(QuizAttempt, Answer.attempt_id == QuizAttempt.id)
        .join(Question, Answer.question_id == Question.id)
        .filter(QuizAttempt.user_id == user_id)
        .all()
    )

    topic_stats: dict[str, dict] = defaultdict(lambda: {"correct": 0, "total": 0})
    for answer, question in all_user_answers:
        topic = question.topic or "General"
        topic_stats[topic]["total"] += 1
        if answer.is_correct:
            topic_stats[topic]["correct"] += 1

    # Upsert weak topics (only keep topics with accuracy < 100% and at least 1 attempt)
    existing_topics = {
        wt.topic: wt
        for wt in db.query(WeakTopic).filter(WeakTopic.user_id == user_id).all()
    }

    for topic, stats in topic_stats.items():
        accuracy = (
            (stats["correct"] / stats["total"] * 100) if stats["total"] > 0 else 0.0
        )
        if topic in existing_topics:
            existing_topics[topic].accuracy_percentage = accuracy
        else:
            db.add(
                WeakTopic(
                    user_id=user_id,
                    topic=topic,
                    accuracy_percentage=accuracy,
                )
            )

    db.commit()

    score_pct = round((score / total * 100)) if total > 0 else 0
    return QuizSubmitResponse(
        attempt_id=attempt.id,
        score=score,
        total_questions=total,
        score_percentage=score_pct,
    )
