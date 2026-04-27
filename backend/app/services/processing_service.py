import logging
from app.db.database import SessionLocal
from app.db.models.summaries import Summary
from app.db.models.quizzes import Quiz
from app.db.models.questions import Question
from app.db.models.options import Option
from app.services.ai_service import NLPipeline

logger = logging.getLogger(__name__)

pipeline = NLPipeline()


def process_lecture_ai(lecture_id: int, extracted_text: str):
    logger.info(f"Starting AI processing for lecture {lecture_id}")

    db = SessionLocal()

    try:
        # ========================
        # 1. Generate Summary
        # ========================
        summary_text = pipeline.summarize(extracted_text)

        if summary_text:
            summary = Summary(
                lecture_id=lecture_id,
                summary_text=summary_text
            )
            db.add(summary)

        # ========================
        # 2. Generate Questions
        # ========================
        questions_data = pipeline.generate_questions(
            extracted_text,
            max_q=5
        )

        if questions_data:
            quiz = Quiz(
                lecture_id=lecture_id,
                title="AI Generated Quiz"
            )
            db.add(quiz)
            db.flush()  # get quiz.id

            for q_data in questions_data:
                question = Question(
                    quiz_id=quiz.id,
                    question_text=q_data["question_text"],
                    question_type=q_data["question_type"],
                    topic=q_data["topic"]
                )
                db.add(question)
                db.flush()

                correct_answer = None

                for opt in q_data["options"]:
                    if opt["is_correct"]:
                        correct_answer = opt["text"]

                    db.add(Option(
                        question_id=question.id,
                        option_text=opt["text"],
                        is_correct=opt["is_correct"]
                    ))

                # safer assignment AFTER loop
                question.correct_answer = correct_answer

        # ========================
        # COMMIT ONCE (important)
        # ========================
        db.commit()

        logger.info(
            f"Completed AI processing for lecture {lecture_id} "
            f"({len(questions_data) if questions_data else 0} questions)"
        )

    except Exception as e:
        logger.exception(f"AI processing failed for lecture {lecture_id}: {e}")
        db.rollback()

    finally:
        db.close()