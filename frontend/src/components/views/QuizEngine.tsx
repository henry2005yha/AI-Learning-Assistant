import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock, CheckCircle, XCircle, ArrowRight, RotateCcw,
  AlertCircle, Trophy, Target, BookOpen, ChevronDown, ChevronUp
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import usePageTitle from '../../hooks/usePageTitle';

interface Option {
  id: number;
  option_text: string;
  is_correct: boolean;
}

interface Question {
  id: number;
  question_text: string;
  question_type: string;
  topic?: string;
  options: Option[];
}

interface QuizData {
  id: number;
  lecture_id: number;
  title: string;
  questions: Question[];
}

const QuizEngine = () => {
  const { id } = useParams();
  const [currentIdx, setCurrentIdx] = useState(0);
  // answers: map from question index -> selected option index
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [timeLeft, setTimeLeft] = useState(300);
  const [isFinished, setIsFinished] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [expandedReview, setExpandedReview] = useState<number | null>(null);

  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Dynamic browser tab title
  usePageTitle(quizData?.title ? `Quiz – ${quizData.title}` : 'Practice Quiz');

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        axios.defaults.withCredentials = true;
        const res = await axios.get(`http://localhost:8000/lectures/${id}/quiz`);
        setQuizData(res.data);
      } catch (err: any) {
        if (err.response?.status === 404) {
          setError('Quiz not yet generated. Please wait a moment and refresh.');
        } else {
          setError('Failed to fetch quiz data.');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [id]);

  // Timer logic
  useEffect(() => {
    if (loading || !quizData || isFinished || timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, isFinished, loading, quizData]);

  // Auto-finish when time runs out
  useEffect(() => {
    if (timeLeft === 0 && quizData && !isFinished) {
      handleFinish();
    }
  }, [timeLeft]);

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-[calc(100vh-6rem)] gap-4">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-200 border-t-purple-600"></div>
        <p className="text-gray-500 font-medium animate-pulse">Loading quiz...</p>
      </div>
    );
  }

  if (error || !quizData || !quizData.questions || quizData.questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-6rem)] text-gray-500 gap-4">
        <div className="p-6 bg-amber-50 rounded-full">
          <AlertCircle size={48} className="text-amber-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-700">{error || 'No questions found'}</h2>
        <p className="text-sm text-gray-400">The AI might still be processing this lecture.</p>
        <button
          onClick={() => navigate(`/dashboard/lectures/${id}`)}
          className="mt-2 px-5 py-2.5 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 transition-colors"
        >
          Return to Lecture
        </button>
      </div>
    );
  }

  const totalQuestions = quizData.questions.length;
  const currentQuestion = quizData.questions[currentIdx];

  const handleSelectOption = (index: number) => {
    if (answers[currentIdx] !== undefined) return;
    const newAnswers = [...answers];
    newAnswers[currentIdx] = index;
    setAnswers(newAnswers);
  };

  const nextQuestion = () => {
    if (currentIdx < totalQuestions - 1) {
      setCurrentIdx(currentIdx + 1);
    } else {
      handleFinish();
    }
  };

  const handleFinish = async () => {
    setIsFinished(true);
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const submissions = quizData.questions.map((q, qIdx) => {
        const selectedAnswerIdx = answers[qIdx];
        const selectedOption = selectedAnswerIdx !== undefined ? q.options[selectedAnswerIdx] : null;
        return {
          question_id: q.id,
          selected_option_id: selectedOption ? selectedOption.id : q.options[0].id,
        };
      });

      axios.defaults.withCredentials = true;
      await axios.post(`http://localhost:8000/lectures/${id}/quiz/submit`, {
        answers: submissions,
      });
    } catch (err) {
      console.error('Failed to submit quiz results:', err);
      setSubmitError('Results could not be saved, but your score is shown below.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculateScore = () => {
    let score = 0;
    answers.forEach((ansIdx, qIdx) => {
      const question = quizData.questions[qIdx];
      if (ansIdx !== undefined && question.options[ansIdx]?.is_correct) {
        score++;
      }
    });
    return score;
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // ── Results Screen ────────────────────────────────────────────────────────
  if (isFinished) {
    const score = calculateScore();
    const scorePct = Math.round((score / totalQuestions) * 100);
    const isExcellent = scorePct >= 80;
    const isGood = scorePct >= 60;

    const motivationalMsg = isExcellent
      ? { label: 'Excellent Work! 🎉', color: 'text-emerald-600' }
      : isGood
        ? { label: 'Good Effort! Keep Going 💪', color: 'text-blue-600' }
        : { label: `Keep Practicing! You'll get there 📚`, color: 'text-amber-600' };

    const ringColor = isExcellent ? '#10b981' : isGood ? '#3b82f6' : '#f59e0b';
    const circumference = 2 * Math.PI * 40;
    const strokeOffset = circumference - (scorePct / 100) * circumference;

    // Group wrong answers by topic for a quick insight
    const weakTopicsLocal: Record<string, number> = {};
    answers.forEach((ansIdx, qIdx) => {
      const q = quizData.questions[qIdx];
      if (ansIdx === undefined || !q.options[ansIdx]?.is_correct) {
        const topic = q.topic || 'General';
        weakTopicsLocal[topic] = (weakTopicsLocal[topic] || 0) + 1;
      }
    });

    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        {/* Score Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-2xl shadow-md border border-gray-100 p-8 text-center"
        >
          <div className="inline-flex items-center justify-center p-3 bg-purple-50 rounded-full mb-4">
            <Trophy size={28} className="text-purple-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">Quiz Completed!</h2>
          <p className={`font-semibold text-lg mb-6 ${motivationalMsg.color}`}>
            {motivationalMsg.label}
          </p>

          {/* Score Ring */}
          <div className="flex justify-center mb-6">
            <div className="relative w-28 h-28">
              <svg width="112" height="112" viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="40" fill="none" stroke="#f3f4f6" strokeWidth="10" />
                <circle
                  cx="50" cy="50" r="40" fill="none"
                  stroke={ringColor}
                  strokeWidth="10"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-gray-900">{scorePct}%</span>
                <span className="text-xs text-gray-400">{score}/{totalQuestions}</span>
              </div>
            </div>
          </div>

          {isSubmitting && (
            <p className="text-sm text-gray-400 animate-pulse mb-4">Saving results...</p>
          )}
          {submitError && (
            <p className="text-xs text-amber-500 mb-4">{submitError}</p>
          )}

          {/* Weak topic insight */}
          {Object.keys(weakTopicsLocal).length > 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 mb-6 text-left">
              <div className="flex items-center gap-2 mb-2">
                <Target size={16} className="text-amber-600" />
                <span className="text-sm font-semibold text-amber-700">Topics to Review</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.keys(weakTopicsLocal).map((topic) => (
                  <span key={topic} className="px-2.5 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
                    {topic} ({weakTopicsLocal[topic]} wrong)
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full flex justify-center items-center gap-2 py-3 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-xl transition-colors shadow-sm"
            >
              View Weak Topics on Dashboard
            </button>
            <button
              onClick={() => { setAnswers([]); setCurrentIdx(0); setIsFinished(false); setTimeLeft(300); }}
              className="w-full flex justify-center items-center gap-2 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
            >
              <RotateCcw size={18} /> Retake Quiz
            </button>
            <button
              onClick={() => navigate(`/dashboard/lectures/${id}`)}
              className="w-full flex justify-center items-center py-3 text-gray-500 hover:text-gray-700 font-medium transition-colors text-sm"
            >
              Return to Lecture
            </button>
          </div>
        </motion.div>

        {/* Per-question Review */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
              <BookOpen size={18} className="text-purple-500" />
              Question Review
            </h3>
          </div>
          <div className="divide-y divide-gray-50">
            {quizData.questions.map((q, qIdx) => {
              const selectedIdx = answers[qIdx];
              const selectedOption = selectedIdx !== undefined ? q.options[selectedIdx] : null;
              const wasCorrect = selectedOption?.is_correct ?? false;
              const correctOption = q.options.find(o => o.is_correct);
              const isExpanded = expandedReview === qIdx;

              return (
                <div key={q.id} className="p-4">
                  <button
                    className="w-full flex items-start justify-between gap-3 text-left"
                    onClick={() => setExpandedReview(isExpanded ? null : qIdx)}
                  >
                    <div className="flex items-start gap-3 flex-1">
                      <div className={`mt-0.5 flex-shrink-0 rounded-full p-1 ${wasCorrect ? 'bg-green-100' : 'bg-red-100'}`}>
                        {wasCorrect
                          ? <CheckCircle size={14} className="text-green-600" />
                          : <XCircle size={14} className="text-red-500" />
                        }
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800 leading-snug">{q.question_text}</p>
                        {q.topic && (
                          <span className="inline-block mt-1 text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                            {q.topic}
                          </span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp size={16} className="text-gray-400 flex-shrink-0 mt-1" /> : <ChevronDown size={16} className="text-gray-400 flex-shrink-0 mt-1" />}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 ml-7 space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = selectedIdx === optIdx;
                            const isCorrect = opt.is_correct;
                            let cls = 'border-gray-100 bg-gray-50 text-gray-600';
                            if (isCorrect) cls = 'border-green-300 bg-green-50 text-green-800 font-medium';
                            else if (isSelected && !isCorrect) cls = 'border-red-300 bg-red-50 text-red-700 line-through';
                            return (
                              <div key={opt.id} className={`px-3 py-2 rounded-lg border text-xs ${cls}`}>
                                {opt.option_text}
                                {isCorrect && <span className="ml-2 text-green-600 font-semibold">✓ Correct</span>}
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── Quiz in Progress ────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto py-8">
      {/* Header */}
      <header className="flex justify-between items-end mb-8">
        <div>
          <p className="text-xs font-semibold text-purple-600 uppercase tracking-widest mb-2">
            Question {currentIdx + 1} of {totalQuestions}
          </p>
          <div className="flex gap-1.5">
            {quizData.questions.map((_: any, i: number) => (
              <div
                key={i}
                className={`h-1.5 w-8 sm:w-12 rounded-full transition-all duration-300 ${i < currentIdx ? 'bg-purple-600' :
                    i === currentIdx ? 'bg-purple-300' : 'bg-gray-200'
                  }`}
              />
            ))}
          </div>
        </div>

        <div className={`flex items-center gap-2 font-mono text-lg font-semibold px-4 py-2 rounded-xl transition-colors
           ${timeLeft < 60 ? 'bg-red-50 text-red-600 animate-pulse' : 'bg-white border border-gray-200 text-gray-700'}
        `}>
          <Clock size={18} />
          {formatTime(timeLeft)}
        </div>
      </header>

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIdx}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.22 }}
          className="bg-white p-6 sm:p-10 rounded-2xl shadow-sm border border-gray-100"
        >
          {currentQuestion.topic && (
            <span className="inline-block mb-4 px-3 py-1 bg-purple-50 text-purple-600 text-xs font-semibold rounded-full tracking-wide uppercase">
              {currentQuestion.topic}
            </span>
          )}
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 leading-relaxed mb-8">
            {currentQuestion.question_text}
          </h2>

          <div className="space-y-3">
            {currentQuestion.options.map((option: Option, index: number) => {
              const isSelected = answers[currentIdx] === index;
              const isCorrect = option.is_correct;
              const showResult = answers[currentIdx] !== undefined;

              let borderClass = 'border-gray-200 hover:border-purple-300 hover:bg-purple-50 cursor-pointer';
              let icon = null;

              if (showResult) {
                if (isCorrect) {
                  borderClass = 'border-green-400 bg-green-50';
                  icon = <CheckCircle className="text-green-500 flex-shrink-0" size={20} />;
                } else if (isSelected) {
                  borderClass = 'border-red-400 bg-red-50';
                  icon = <XCircle className="text-red-500 flex-shrink-0" size={20} />;
                } else {
                  borderClass = 'border-gray-100 opacity-50';
                }
              } else if (isSelected) {
                borderClass = 'border-purple-500 bg-purple-50';
              }

              return (
                <button
                  key={index}
                  disabled={showResult}
                  onClick={() => handleSelectOption(index)}
                  className={`w-full flex items-center justify-between p-4 border-2 rounded-xl text-left transition-all duration-150 ${borderClass}`}
                >
                  <span className={`text-base font-medium ${showResult && isCorrect ? 'text-green-800' :
                      showResult && isSelected ? 'text-red-800' : 'text-gray-700'
                    }`}>
                    {option.option_text}
                  </span>
                  {icon}
                </button>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100 flex justify-end">
            <button
              onClick={nextQuestion}
              disabled={answers[currentIdx] === undefined}
              className={`flex items-center gap-2 px-7 py-3 rounded-xl font-semibold transition-all duration-150 ${answers[currentIdx] !== undefined
                  ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
            >
              {currentIdx === totalQuestions - 1 ? 'Finish Quiz' : 'Next Question'}
              {currentIdx !== totalQuestions - 1 && <ArrowRight size={18} />}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default QuizEngine;
