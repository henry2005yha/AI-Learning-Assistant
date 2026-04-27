from alembic import op
import sqlalchemy as sa

revision = '001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():

    op.create_table(
        'users',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('email', sa.String(150), nullable=False, unique=True),
        sa.Column('password_hash', sa.Text, nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.func.now())
    )

    op.create_table(
        'lectures',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('user_id', sa.Integer, sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(255)),
        sa.Column('file_path', sa.Text),
        sa.Column('uploaded_at', sa.TIMESTAMP, server_default=sa.func.now())
    )

    op.create_table(
        'summaries',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('lecture_id', sa.Integer, sa.ForeignKey('lectures.id', ondelete='CASCADE'), nullable=False),
        sa.Column('summary_text', sa.Text, nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.func.now())
    )

    op.create_table(
        'quizzes',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('lecture_id', sa.Integer, sa.ForeignKey('lectures.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(255)),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.func.now())
    )

    op.create_table(
        'questions',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('quiz_id', sa.Integer, sa.ForeignKey('quizzes.id', ondelete='CASCADE'), nullable=False),
        sa.Column('question_text', sa.Text, nullable=False),
        sa.Column('question_type', sa.String(50)),
        sa.Column('correct_answer', sa.Text),
        sa.Column('topic', sa.String(100))
    )

    op.create_table(
        'options',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('question_id', sa.Integer, sa.ForeignKey('questions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('option_text', sa.Text, nullable=False),
        sa.Column('is_correct', sa.Boolean, default=False)
    )

    op.create_table(
        'quiz_attempts',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('quiz_id', sa.Integer, sa.ForeignKey('quizzes.id', ondelete='CASCADE'), nullable=False),
        sa.Column('user_id', sa.Integer, sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('score', sa.Integer),
        sa.Column('total_questions', sa.Integer),
        sa.Column('attempt_date', sa.TIMESTAMP, server_default=sa.func.now())
    )

    op.create_table(
        'answers',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('question_id', sa.Integer, sa.ForeignKey('questions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('attempt_id', sa.Integer, sa.ForeignKey('quiz_attempts.id', ondelete='CASCADE'), nullable=False),
        sa.Column('selected_answer', sa.Text),
        sa.Column('is_correct', sa.Boolean)
    )

    op.create_table(
        'weak_topics',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('user_id', sa.Integer, sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('topic', sa.String(100)),
        sa.Column('accuracy_percentage', sa.Float),
        sa.Column('last_updated', sa.TIMESTAMP, server_default=sa.func.now())
    )


def downgrade():
    op.drop_table('weak_topics')
    op.drop_table('answers')
    op.drop_table('quiz_attempts')
    op.drop_table('options')
    op.drop_table('questions')
    op.drop_table('quizzes')
    op.drop_table('summaries')
    op.drop_table('lectures')
    op.drop_table('users')