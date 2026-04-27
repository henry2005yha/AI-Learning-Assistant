import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PlayCircle, Clock, CheckCircle2, Upload, BookOpen,
  Brain, TrendingDown, RefreshCw, BarChart3,
  Star, AlertCircle, ArrowRight, Search, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import usePageTitle from '../../hooks/usePageTitle';
import AIInsightBanner from '../ui/AIInsightBanner';

interface Lecture {
  id: number;
  title: string;
  uploaded_at: string | null;
  status: string;
  has_quiz: boolean;
  quiz_attempted: boolean;
  latest_score_percentage: number | null;
}

interface WeakTopic {
  id: number;
  topic: string;
  accuracy_percentage: number;
  last_updated: string | null;
}

interface Stats {
  total_lectures: number;
  total_quizzes_taken: number;
  average_score: number;
}

const LECTURES_PER_PAGE = 6;

const formatDate = (isoStr: string | null): string => {
  if (!isoStr) return 'Recently uploaded';
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const scoreGradient = (score: number) => {
  if (score >= 80) return 'from-emerald-400 to-teal-500';
  if (score >= 60) return 'from-blue-400 to-indigo-500';
  if (score >= 40) return 'from-amber-400 to-orange-500';
  return 'from-red-400 to-rose-500';
};

const Dashboard = () => {
  usePageTitle('Dashboard');

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [weakTopics, setWeakTopics] = useState<WeakTopic[]>([]);
  const [stats, setStats] = useState<Stats>({ total_lectures: 0, total_quizzes_taken: 0, average_score: 0 });
  const [loading, setLoading] = useState(true);

  // Search & pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const navigate = useNavigate();

  const fetchAll = async () => {
    setLoading(true);
    try {
      axios.defaults.withCredentials = true;
      const [lecturesRes, weakTopicsRes, statsRes] = await Promise.allSettled([
        axios.get('http://localhost:8000/lectures/'),
        axios.get('http://localhost:8000/lectures/weak-topics'),
        axios.get('http://localhost:8000/lectures/stats'),
      ]);

      if (lecturesRes.status === 'fulfilled') {
        setLectures(lecturesRes.value.data.map((lec: any) => ({
          id: lec.id,
          title: lec.title,
          uploaded_at: lec.uploaded_at,
          has_quiz: lec.has_quiz ?? false,
          quiz_attempted: lec.quiz_attempted ?? false,
          latest_score_percentage: lec.latest_score_percentage ?? null,
          status: lec.quiz_attempted ? 'Completed' : lec.has_quiz ? 'In Progress' : 'Processing',
        })));
      }
      if (weakTopicsRes.status === 'fulfilled') setWeakTopics(weakTopicsRes.value.data);
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data);
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  // Reset to page 1 when search changes
  useEffect(() => { setCurrentPage(1); }, [searchQuery]);

  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const firstName = user?.name ? user.name.split(' ')[0] : 'there';

  // Filtered lectures
  const filteredLectures = useMemo(() => {
    if (!searchQuery.trim()) return lectures;
    const q = searchQuery.toLowerCase().trim();
    return lectures.filter((l) => l.title.toLowerCase().includes(q));
  }, [lectures, searchQuery]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredLectures.length / LECTURES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedLectures = filteredLectures.slice(
    (safePage - 1) * LECTURES_PER_PAGE,
    safePage * LECTURES_PER_PAGE,
  );

  // Page number range (show at most 5 page buttons)
  const pageNumbers = useMemo(() => {
    const range: number[] = [];
    const delta = 2;
    const start = Math.max(1, safePage - delta);
    const end = Math.min(totalPages, safePage + delta);
    for (let i = start; i <= end; i++) range.push(i);
    return range;
  }, [safePage, totalPages]);

  // Show only top 3 weakest topics (sorted asc by accuracy)
  const topWeakTopics = [...weakTopics]
    .sort((a, b) => a.accuracy_percentage - b.accuracy_percentage)
    .slice(0, 3);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-48 bg-gray-200 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="h-40 bg-gray-200 rounded-2xl" />)}
          </div>
          <div className="h-64 bg-gray-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Lectures',
      value: stats.total_lectures,
      icon: <BookOpen size={20} />,
      color: 'bg-purple-50 text-purple-600',
      iconBg: 'bg-purple-100',
      title: 'Total lecture PDFs uploaded',
    },
    {
      label: 'Quizzes Taken',
      value: stats.total_quizzes_taken,
      icon: <Brain size={20} />,
      color: 'bg-blue-50 text-blue-600',
      iconBg: 'bg-blue-100',
      title: 'Total quiz attempts across all lectures',
    },
    {
      label: 'Avg Score',
      value: `${stats.average_score}%`,
      icon: <BarChart3 size={20} />,
      color: stats.average_score >= 70 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
      iconBg: stats.average_score >= 70 ? 'bg-emerald-100' : 'bg-amber-100',
      title: 'Your average quiz score across all attempts',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-8"
    >
      {/* ── Header ── */}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 truncate">
            Welcome back, {firstName}!
          </h1>
          <p className="text-gray-500 mt-0.5 text-sm">Here's your learning progress.</p>
        </div>
        <button
          onClick={fetchAll}
          title="Refresh dashboard data"
          className="flex-shrink-0 p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-colors"
        >
          <RefreshCw size={18} />
        </button>
      </header>

      {/* ── AI Insight Banner ── */}
      <AIInsightBanner />

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            title={card.title}
            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 flex items-center gap-3 sm:gap-4"
          >
            <div className={`p-2.5 sm:p-3 rounded-xl flex-shrink-0 ${card.iconBg} ${card.color}`}>
              {card.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-gray-900">{card.value}</p>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mt-0.5 truncate">
                {card.label}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Main grid: lectures + weak topics ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Lectures — takes 2/3 on xl */}
        <section className="xl:col-span-2 space-y-4">
          {/* Section header */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-lg font-semibold text-gray-800">My Lectures</h2>
            <button
              onClick={() => navigate('/dashboard/upload')}
              title="Upload a new PDF lecture"
              className="flex items-center gap-1.5 text-sm font-medium text-purple-600 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Upload size={13} />
              Upload New
            </button>
          </div>

          {/* ── Search bar ── */}
          <div className="relative">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
              <Search size={15} className="text-gray-400" />
            </div>
            <input
              id="lecture-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lectures by title…"
              className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-300 focus:border-purple-400 placeholder-gray-400 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {/* Search meta */}
          {searchQuery && (
            <p className="text-xs text-gray-400">
              {filteredLectures.length === 0
                ? 'No lectures match your search.'
                : `Showing ${filteredLectures.length} result${filteredLectures.length !== 1 ? 's' : ''} for "${searchQuery}"`}
            </p>
          )}

          {/* Card grid */}
          <AnimatePresence mode="wait">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" key={`${safePage}-${searchQuery}`}>
              {pagedLectures.map((lecture, i) => {
                const progressValue =
                  lecture.quiz_attempted && lecture.latest_score_percentage !== null
                    ? lecture.latest_score_percentage
                    : lecture.has_quiz ? 50 : 20;

                const progressGradient =
                  lecture.quiz_attempted && lecture.latest_score_percentage !== null
                    ? scoreGradient(lecture.latest_score_percentage)
                    : lecture.has_quiz
                    ? 'from-purple-400 to-indigo-500'
                    : 'from-gray-300 to-gray-400';

                const statusIcon =
                  lecture.status === 'Completed' ? <CheckCircle2 size={16} /> :
                  lecture.status === 'In Progress' ? <PlayCircle size={16} /> :
                  <Clock size={16} />;

                const statusColor =
                  lecture.status === 'Completed' ? 'bg-emerald-100 text-emerald-600' :
                  lecture.status === 'In Progress' ? 'bg-blue-100 text-blue-600' :
                  'bg-gray-100 text-gray-500';

                const cardTitle =
                  lecture.status === 'Completed'
                    ? `Quiz completed — scored ${lecture.latest_score_percentage ?? 0}%. Click to review.`
                    : lecture.status === 'In Progress'
                    ? 'Quiz ready — click to open and start practising'
                    : 'AI is still generating your quiz and summary';

                return (
                  <motion.div
                    key={lecture.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ delay: i * 0.04 }}
                    whileHover={{ y: -2, boxShadow: '0 8px 28px rgba(109,40,217,0.09)' }}
                    onClick={() => navigate(`/dashboard/lectures/${lecture.id}`)}
                    title={cardTitle}
                    className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md border border-gray-100 cursor-pointer transition-all duration-200"
                  >
                    {/* Top row: icon + date */}
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-1.5 rounded-lg ${statusColor}`} title={cardTitle}>
                        {statusIcon}
                      </div>
                      <span className="text-xs text-gray-400">{formatDate(lecture.uploaded_at)}</span>
                    </div>

                    {/* Title */}
                    <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2 mb-3">
                      {lecture.title}
                    </h3>

                    {/* Badge row */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-4">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        lecture.status === 'Completed' ? 'bg-emerald-50 text-emerald-600' :
                        lecture.status === 'In Progress' ? 'bg-blue-50 text-blue-600' :
                        'bg-gray-50 text-gray-500'
                      }`}>
                        {lecture.status}
                      </span>

                      {lecture.quiz_attempted && lecture.latest_score_percentage !== null && (
                        <span
                          title="Latest quiz score"
                          className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            lecture.latest_score_percentage >= 80 ? 'bg-emerald-50 text-emerald-600' :
                            lecture.latest_score_percentage >= 60 ? 'bg-blue-50 text-blue-600' :
                            lecture.latest_score_percentage >= 40 ? 'bg-amber-50 text-amber-600' :
                            'bg-red-50 text-red-500'
                          }`}
                        >
                          <Star size={9} />
                          {lecture.latest_score_percentage}%
                        </span>
                      )}

                      {lecture.has_quiz && !lecture.quiz_attempted && (
                        <span
                          title="Quiz is ready — click to start"
                          className="flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-600"
                        >
                          <PlayCircle size={9} />
                          Take Quiz
                        </span>
                      )}

                      {!lecture.has_quiz && (
                        <span
                          title="AI is still generating your quiz and summary"
                          className="flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-gray-50 text-gray-400"
                        >
                          <AlertCircle size={9} />
                          Processing
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-400">
                          {lecture.quiz_attempted ? 'Quiz Score' : lecture.has_quiz ? 'Progress' : 'Processing'}
                        </span>
                        <span
                          className={`font-semibold ${
                            lecture.quiz_attempted && lecture.latest_score_percentage !== null
                              ? lecture.latest_score_percentage >= 60 ? 'text-emerald-600' : 'text-red-500'
                              : 'text-purple-500'
                          }`}
                        >
                          {lecture.quiz_attempted && lecture.latest_score_percentage !== null
                            ? `${lecture.latest_score_percentage}%`
                            : lecture.has_quiz ? '—' : '…'}
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`bg-gradient-to-r ${progressGradient} h-1.5 rounded-full transition-all duration-700`}
                          style={{ width: `${progressValue}%` }}
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {filteredLectures.length === 0 && (
                <div className="col-span-full flex flex-col items-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 text-center">
                  <div className="p-4 bg-purple-50 rounded-full mb-4">
                    {searchQuery
                      ? <Search size={30} className="text-purple-300" />
                      : <BookOpen size={30} className="text-purple-300" />}
                  </div>
                  <p className="font-semibold text-gray-700 mb-1">
                    {searchQuery ? 'No lectures found' : 'No lectures yet'}
                  </p>
                  <p className="text-sm text-gray-400 mb-4">
                    {searchQuery
                      ? `No results for "${searchQuery}". Try a different term.`
                      : 'Upload a PDF to get started!'}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={() => navigate('/dashboard/upload')}
                      className="px-5 py-2.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors"
                    >
                      Upload Lecture
                    </button>
                  )}
                </div>
              )}
            </div>
          </AnimatePresence>

          {/* ── Pagination ── */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-gray-400">
                Page {safePage} of {totalPages} &nbsp;·&nbsp; {filteredLectures.length} lecture{filteredLectures.length !== 1 ? 's' : ''}
              </p>

              <div className="flex items-center gap-1">
                {/* Prev */}
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  title="Previous page"
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-purple-50 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={16} />
                </button>

                {/* Page numbers */}
                {pageNumbers.map((n) => (
                  <button
                    key={n}
                    onClick={() => setCurrentPage(n)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                      n === safePage
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-purple-50 hover:text-purple-600'
                    }`}
                  >
                    {n}
                  </button>
                ))}

                {/* Next */}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  title="Next page"
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-purple-50 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ── Weak Topics panel (top 3) ── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800">Weak Topics</h2>
            {weakTopics.length > 0 && (
              <button
                onClick={() => navigate('/dashboard/weak-topics')}
                title="View all topics with detailed breakdown"
                className="flex items-center gap-1 text-xs font-medium text-purple-600 hover:text-purple-800 transition-colors"
              >
                View All <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <p className="text-xs text-gray-400 mb-4">
              Top areas needing attention — based on your quiz answers.
            </p>

            {topWeakTopics.length === 0 ? (
              <div className="flex flex-col items-center text-center py-8">
                <div className="p-4 bg-gray-50 rounded-full mb-3">
                  <Brain size={26} className="text-gray-300" />
                </div>
                <p className="text-sm font-semibold text-gray-600 mb-1">No data yet</p>
                <p className="text-xs text-gray-400">Take a quiz to identify your weak topics!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {topWeakTopics.map((topic, i) => {
                  const isWeak = topic.accuracy_percentage < 60;
                  return (
                    <motion.div
                      key={topic.id}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.07 }}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TrendingDown
                            size={13}
                            className={`flex-shrink-0 ${isWeak ? 'text-red-400' : 'text-emerald-500'}`}
                          />
                          <span
                            className="text-sm font-medium text-gray-800 truncate"
                            title={topic.topic}
                          >
                            {topic.topic}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-bold ml-2 flex-shrink-0 ${isWeak ? 'text-red-500' : 'text-emerald-600'}`}
                          title={isWeak ? 'Below 60% — needs practice' : 'Above 60% — good progress'}
                        >
                          {Math.round(topic.accuracy_percentage)}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-700 ${
                            isWeak
                              ? 'bg-gradient-to-r from-red-400 to-rose-500'
                              : 'bg-gradient-to-r from-emerald-400 to-teal-500'
                          }`}
                          style={{ width: `${topic.accuracy_percentage}%` }}
                        />
                      </div>
                    </motion.div>
                  );
                })}

                <button
                  onClick={() => navigate('/dashboard/weak-topics')}
                  className="w-full mt-1 py-2.5 text-sm font-medium text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                >
                  See full breakdown <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
};

export default Dashboard;
