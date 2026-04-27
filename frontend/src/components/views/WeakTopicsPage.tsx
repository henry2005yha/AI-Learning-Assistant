import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingDown, TrendingUp, Brain, Search, ChevronLeft,
  RefreshCw, Target, AlertTriangle, CheckCircle2, BookOpen,
  Upload, Lightbulb, BarChart2, Filter
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import usePageTitle from '../../hooks/usePageTitle';

interface WeakTopic {
  id: number;
  topic: string;
  accuracy_percentage: number;
  last_updated: string | null;
}

type FilterMode = 'all' | 'weak' | 'good';

const tierConfig = (pct: number) => {
  if (pct >= 80) return { label: 'Mastered', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', bar: 'from-emerald-400 to-teal-500', icon: <CheckCircle2 size={15} /> };
  if (pct >= 60) return { label: 'Progressing', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', bar: 'from-blue-400 to-indigo-500', icon: <TrendingUp size={15} /> };
  if (pct >= 40) return { label: 'Needs Work', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', bar: 'from-amber-400 to-orange-500', icon: <AlertTriangle size={15} /> };
  return { label: 'Critical', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', bar: 'from-red-400 to-rose-500', icon: <TrendingDown size={15} /> };
};

const formatDate = (isoStr: string | null): string => {
  if (!isoStr) return 'Unknown';
  return new Date(isoStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const tips: Record<string, string[]> = {
  Critical: [
    'Re-read the lecture material for this topic carefully.',
    'Search for a YouTube explanation or article summary.',
    'Upload a new PDF focused on this topic.',
    'Take the quiz again after reviewing.',
  ],
  'Needs Work': [
    'Review the AI-generated summary for related lectures.',
    'Focus on this topic during your next study session.',
    'Retake the quiz and pay attention to wrong answers.',
  ],
  Progressing: [
    `You're on track! Keep reviewing periodically.`,
    'Try the quiz again to push above 80%.',
  ],
  Mastered: [
    'Great work! Revisit occasionally to stay sharp.',
  ],
};

const WeakTopicsPage = () => {
  usePageTitle('Topic Analysis');

  const [topics, setTopics] = useState<WeakTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expanded, setExpanded] = useState<number | null>(null);
  const navigate = useNavigate();

  const fetchTopics = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      axios.defaults.withCredentials = true;
      const res = await axios.get('http://localhost:8000/lectures/weak-topics');
      // Sort weakest first
      const sorted: WeakTopic[] = [...res.data].sort(
        (a: WeakTopic, b: WeakTopic) => a.accuracy_percentage - b.accuracy_percentage
      );
      setTopics(sorted);
    } catch (err) {
      console.error('Failed to fetch topics', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchTopics(); }, []);

  // ── Derived data ──────────────────────────────────────────────────────────
  const filtered = topics.filter(t => {
    const matchQ = t.topic.toLowerCase().includes(query.toLowerCase());
    const matchF =
      filter === 'all' ? true :
        filter === 'weak' ? t.accuracy_percentage < 60 :
          t.accuracy_percentage >= 60;
    return matchQ && matchF;
  });

  const critical = topics.filter(t => t.accuracy_percentage < 40).length;
  const needsWork = topics.filter(t => t.accuracy_percentage >= 40 && t.accuracy_percentage < 60).length;
  const progressing = topics.filter(t => t.accuracy_percentage >= 60 && t.accuracy_percentage < 80).length;
  const mastered = topics.filter(t => t.accuracy_percentage >= 80).length;
  const avgAccuracy = topics.length
    ? Math.round(topics.reduce((s, t) => s + t.accuracy_percentage, 0) / topics.length)
    : 0;

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse pb-8">
        <div className="h-8 w-48 bg-gray-200 rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-2xl" />)}
        </div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-gray-200 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-10"
    >
      {/* ── Breadcrumb / Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-purple-600 transition-colors mb-1"
          >
            <ChevronLeft size={16} /> Dashboard
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Topic Analysis</h1>
          <p className="text-gray-500 text-sm mt-0.5">Your performance breakdown across all quiz topics.</p>
        </div>
        <button
          onClick={() => fetchTopics(true)}
          disabled={refreshing}
          title="Refresh topics"
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 hover:border-purple-300 hover:text-purple-600 rounded-xl transition-colors shadow-sm"
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* ── Overview cards ── */}
      {topics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Critical', count: critical, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100', icon: <TrendingDown size={18} /> },
            { label: 'Needs Work', count: needsWork, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100', icon: <AlertTriangle size={18} /> },
            { label: 'Progressing', count: progressing, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100', icon: <TrendingUp size={18} /> },
            { label: 'Mastered', count: mastered, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100', icon: <CheckCircle2 size={18} /> },
          ].map((c, i) => (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className={`${c.bg} border ${c.border} rounded-2xl p-4 flex flex-col gap-1`}
            >
              <div className={`${c.color} mb-0.5`}>{c.icon}</div>
              <p className={`text-2xl font-extrabold ${c.color}`}>{c.count}</p>
              <p className="text-xs font-medium text-gray-500">{c.label}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* ── Average accuracy banner ── */}
      {topics.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="p-2.5 bg-purple-100 rounded-xl text-purple-600 flex-shrink-0">
              <BarChart2 size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-500">Overall Topic Accuracy</p>
              <p className="text-2xl font-extrabold text-gray-900">{avgAccuracy}%</p>
            </div>
          </div>
          <div className="w-full sm:w-1/2">
            <div className="flex justify-between text-xs mb-1.5 text-gray-400 font-medium">
              <span>0%</span><span>50%</span><span>100%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${avgAccuracy}%` }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className={`h-3 rounded-full bg-gradient-to-r ${avgAccuracy >= 80 ? 'from-emerald-400 to-teal-500' :
                    avgAccuracy >= 60 ? 'from-blue-400 to-indigo-500' :
                      avgAccuracy >= 40 ? 'from-amber-400 to-orange-500' :
                        'from-red-400 to-rose-500'
                  }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {topics.length === 0 && (
        <div className="flex flex-col items-center text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
          <div className="p-5 bg-gray-50 rounded-full mb-4">
            <Brain size={36} className="text-gray-300" />
          </div>
          <h2 className="text-lg font-bold text-gray-700 mb-1">No topic data yet</h2>
          <p className="text-sm text-gray-400 max-w-xs mx-auto mb-6">
            Take a quiz on any lecture and your topic performance will appear here.
          </p>
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors"
          >
            <BookOpen size={15} /> Go to Dashboard
          </button>
        </div>
      )}

      {/* ── Search + filter bar ── */}
      {topics.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search topics…"
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-300 focus:border-transparent bg-white"
            />
          </div>

          {/* Filter pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={14} className="text-gray-400 flex-shrink-0" />
            {(['all', 'weak', 'good'] as FilterMode[]).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filter === f
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-white border border-gray-200 text-gray-500 hover:border-purple-300 hover:text-purple-600'
                  }`}
              >
                {f === 'all' ? 'All' : f === 'weak' ? 'Weak (<60%)' : 'Good (≥60%)'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Topic list ── */}
      {topics.length > 0 && (
        <div className="space-y-3">
          <AnimatePresence>
            {filtered.length === 0 && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center text-sm text-gray-400 py-8"
              >
                No topics match your search or filter.
              </motion.p>
            )}

            {filtered.map((topic, i) => {
              const tier = tierConfig(topic.accuracy_percentage);
              const isOpen = expanded === topic.id;
              const tipList = tips[tier.label];

              return (
                <motion.div
                  key={topic.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ delay: i * 0.04 }}
                  className={`bg-white border rounded-2xl overflow-hidden shadow-sm transition-shadow ${isOpen ? 'shadow-md' : 'hover:shadow-md'}`}
                >
                  {/* Row header — click to expand */}
                  <button
                    onClick={() => setExpanded(isOpen ? null : topic.id)}
                    className="w-full flex items-center gap-3 sm:gap-4 p-4 sm:p-5 text-left"
                  >
                    {/* Tier icon */}
                    <div className={`flex-shrink-0 p-2 rounded-xl ${tier.bg} ${tier.color} border ${tier.border}`}>
                      {tier.icon}
                    </div>

                    {/* Topic name + date */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate text-sm sm:text-base">{topic.topic}</p>
                      <p className="text-xs text-gray-400 mt-0.5">Last updated: {formatDate(topic.last_updated)}</p>
                    </div>

                    {/* Accuracy % + bar */}
                    <div className="hidden sm:flex flex-col items-end gap-1 w-32 flex-shrink-0">
                      <span className={`text-sm font-bold ${tier.color}`}>
                        {Math.round(topic.accuracy_percentage)}%
                      </span>
                      <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full bg-gradient-to-r ${tier.bar}`}
                          style={{ width: `${topic.accuracy_percentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Mobile: just percentage */}
                    <span className={`sm:hidden text-sm font-bold flex-shrink-0 ${tier.color}`}>
                      {Math.round(topic.accuracy_percentage)}%
                    </span>

                    {/* Tier badge */}
                    <span className={`flex-shrink-0 hidden sm:inline text-xs font-semibold px-2.5 py-1 rounded-full border ${tier.bg} ${tier.color} ${tier.border}`}>
                      {tier.label}
                    </span>

                    {/* Chevron */}
                    <svg
                      className={`flex-shrink-0 w-4 h-4 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {/* Expanded panel */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className={`px-4 sm:px-5 pb-5 pt-2 border-t border-gray-100`}>
                          {/* Mobile bar */}
                          <div className="sm:hidden flex items-center justify-between mb-3">
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${tier.bg} ${tier.color} ${tier.border}`}>
                              {tier.label}
                            </span>
                            <div className="flex items-center gap-2 flex-1 ml-4">
                              <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className={`h-1.5 rounded-full bg-gradient-to-r ${tier.bar}`}
                                  style={{ width: `${topic.accuracy_percentage}%` }}
                                />
                              </div>
                              <span className={`text-xs font-bold ${tier.color}`}>
                                {Math.round(topic.accuracy_percentage)}%
                              </span>
                            </div>
                          </div>

                          {/* Tips */}
                          <div className="flex items-start gap-2 mb-3">
                            <Lightbulb size={15} className="text-amber-500 flex-shrink-0 mt-0.5" />
                            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                              How to improve
                            </p>
                          </div>
                          <ul className="space-y-2 mb-4">
                            {tipList.map((tip, j) => (
                              <li key={j} className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-purple-400 mt-1.5" />
                                {tip}
                              </li>
                            ))}
                          </ul>

                          {/* Action buttons */}
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => navigate('/dashboard')}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 bg-purple-50 text-purple-600 hover:bg-purple-100 rounded-lg transition-colors"
                            >
                              <Target size={13} /> Practice Quiz
                            </button>
                            <button
                              onClick={() => navigate('/dashboard/upload')}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
                            >
                              <Upload size={13} /> Upload Material
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export default WeakTopicsPage;
