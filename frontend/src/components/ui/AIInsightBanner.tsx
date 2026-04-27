import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, TrendingUp, Lightbulb, RefreshCw, X } from 'lucide-react';

interface TipData {
  tip: string;
  lecture_title: string;
  tip_type: 'daily_tip' | 'trend' | 'insight';
}

const TIP_CONFIG = {
  daily_tip: {
    label: 'Daily Study Tip',
    Icon: Lightbulb,
    gradient: 'from-violet-600 via-purple-600 to-indigo-600',
    shimmer: 'from-violet-400/20 via-purple-400/20 to-indigo-400/20',
    badge: 'bg-white/20 text-white',
    iconBg: 'bg-white/15',
  },
  trend: {
    label: "Today's Trend",
    Icon: TrendingUp,
    gradient: 'from-cyan-500 via-teal-500 to-emerald-500',
    shimmer: 'from-cyan-400/20 via-teal-400/20 to-emerald-400/20',
    badge: 'bg-white/20 text-white',
    iconBg: 'bg-white/15',
  },
  insight: {
    label: 'AI Insight',
    Icon: Sparkles,
    gradient: 'from-amber-500 via-orange-500 to-rose-500',
    shimmer: 'from-amber-400/20 via-orange-400/20 to-rose-400/20',
    badge: 'bg-white/20 text-white',
    iconBg: 'bg-white/15',
  },
};

const AIInsightBanner: React.FC = () => {
  const [tipData, setTipData] = useState<TipData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Stable ref so the manual refresh callback can abort any in-flight request
  const abortRef = useRef<AbortController | null>(null);

  const fetchTip = useCallback(async (isRefresh = false) => {
    // Cancel any previous in-flight request before starting a new one
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isRefresh) setIsRefreshing(true);
    else setLoading(true);

    try {
      const res = await fetch('http://localhost:8000/lectures/daily-tip', {
        credentials: 'include',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: TipData = await res.json();
      setTipData(data);
    } catch (err: unknown) {
      // Ignore abort errors (caused by StrictMode double-mount or user refresh)
      if (err instanceof Error && err.name === 'AbortError') return;
      // Other errors: silently fail — banner simply won't show
    } finally {
      // Only clear loading flags if this request wasn't aborted
      if (!controller.signal.aborted) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchTip();
    // Cleanup: abort the request if StrictMode unmounts before it completes
    return () => { abortRef.current?.abort(); };
  }, [fetchTip]);

  if (dismissed || (!loading && !tipData)) return null;

  // ── Skeleton state ──
  if (loading) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 p-4 animate-pulse">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-24 bg-white/25 rounded-full" />
            <div className="h-4 w-3/4 bg-white/20 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!tipData) return null;

  const config = TIP_CONFIG[tipData.tip_type] ?? TIP_CONFIG.insight;
  const { Icon } = config;

  return (
    <AnimatePresence>
      <motion.div
        key={tipData.tip}
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${config.gradient} shadow-lg`}
        role="banner"
        aria-label="AI daily study insight"
      >
        {/* Animated shimmer overlay */}
        <motion.div
          className={`absolute inset-0 bg-gradient-to-r ${config.shimmer} pointer-events-none`}
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'linear', delay: 1 }}
        />

        {/* Subtle dot pattern */}
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative flex items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
          {/* Icon */}
          <div className={`flex-shrink-0 p-2 rounded-xl ${config.iconBg}`}>
            <Icon size={18} className="text-white" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${config.badge}`}>
                {config.label}
              </span>
              <span className="text-white/60 text-[10px] hidden sm:block truncate">
                based on: {tipData.lecture_title}
              </span>
            </div>
            <p className="text-white text-sm font-medium leading-snug line-clamp-2">
              {tipData.tip}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 flex-shrink-0 ml-1">
            {/* Refresh */}
            <button
              id="ai-banner-refresh"
              onClick={() => fetchTip(true)}
              disabled={isRefreshing}
              title="Get a new tip"
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/15 transition-all disabled:opacity-40"
            >
              <motion.div
                animate={isRefreshing ? { rotate: 360 } : { rotate: 0 }}
                transition={isRefreshing ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : {}}
              >
                <RefreshCw size={14} />
              </motion.div>
            </button>

            {/* Dismiss */}
            <button
              id="ai-banner-dismiss"
              onClick={() => setDismissed(true)}
              title="Dismiss"
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/15 transition-all"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AIInsightBanner;
