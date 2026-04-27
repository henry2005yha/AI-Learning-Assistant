import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, BrainCircuit, AlertCircle, ChevronLeft,
  Layers, FileText, Loader2, BookMarked
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Document, Page, pdfjs } from 'react-pdf';
import usePageTitle from '../../hooks/usePageTitle';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// ── Skeleton loaders ──────────────────────────────────────────────────────
const SummarySkeleton = () => (
  <div className="space-y-3 animate-pulse">
    {[...Array(5)].map((_, i) => (
      <div key={i} className={`h-3.5 bg-gray-200 rounded-full ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />
    ))}
  </div>
);

const LectureViewer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'summary' | 'topics'>('summary');
  const [lecture, setLecture] = useState<any>(null);
  const [summary, setSummary] = useState<string>('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfScale, setPdfScale] = useState(1.0);
  const [pdfError, setPdfError] = useState(false);

  // Dynamic browser tab title
  usePageTitle(lecture?.title ?? 'Lecture Viewer');

  useEffect(() => {
    const fetchLectureData = async () => {
      try {
        axios.defaults.withCredentials = true;
        const lectureRes = await axios.get(`http://localhost:8000/lectures/${id}`);
        setLecture(lectureRes.data);
      } catch (err) {
        console.error('Failed to fetch lecture', err);
      } finally {
        setLoading(false);
      }

      // Fetch summary independently so we can show shimmer
      try {
        const summaryRes = await axios.get(`http://localhost:8000/lectures/${id}/summary`);
        setSummary(summaryRes.data.summary_text);
      } catch {
        setSummary('');
      } finally {
        setSummaryLoading(false);
      }

      // Fetch quiz for topic extraction
      try {
        const quizRes = await axios.get(`http://localhost:8000/lectures/${id}/quiz`);
        const extractedTopics: string[] = [];
        (quizRes.data.questions || []).forEach((q: any) => {
          if (q.topic && !extractedTopics.includes(q.topic)) {
            extractedTopics.push(q.topic);
          }
        });
        setTopics(extractedTopics);
      } catch {
        setTopics([]);
      }
    };

    fetchLectureData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-[calc(100vh-6rem)] gap-4">
        <div className="animate-spin rounded-full h-14 w-14 border-4 border-purple-200 border-t-purple-600" />
        <p className="text-gray-400 font-medium animate-pulse">Loading lecture...</p>
      </div>
    );
  }

  if (!lecture) {
    return (
      <div className="flex flex-col justify-center items-center h-[calc(100vh-6rem)] text-gray-500 gap-4">
        <div className="p-6 bg-gray-100 rounded-full">
          <AlertCircle size={42} className="text-gray-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-700">Lecture not found</h2>
        <button
          onClick={() => navigate('/dashboard')}
          className="px-5 py-2.5 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 transition-colors"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const tabs = [
    { key: 'summary', label: 'Key Insights', icon: <BrainCircuit size={15} /> },
    { key: 'topics', label: 'Topics Covered', icon: <Layers size={15} /> },
  ] as const;

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-4 flex-shrink-0">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-purple-600 transition-colors"
        >
          <ChevronLeft size={16} />
          Dashboard
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-700 truncate max-w-xs">{lecture.title}</span>
      </div>

      {/* Main Content */}
      <div className="flex flex-col lg:flex-row flex-1 gap-5 min-h-0">

        {/* Left Pane: PDF Viewer */}
        <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
          {/* PDF Toolbar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50 flex-shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <FileText size={14} className="text-purple-500" />
              <span className="font-medium truncate max-w-[180px]">{lecture.title}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPdfScale(s => Math.max(0.7, s - 0.1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 text-sm font-bold transition-colors"
              >−</button>
              <span className="text-xs text-gray-500 font-mono w-10 text-center">{Math.round(pdfScale * 100)}%</span>
              <button
                onClick={() => setPdfScale(s => Math.min(2.0, s + 0.1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 text-sm font-bold transition-colors"
              >+</button>
            </div>
          </div>

          {/* PDF Content */}
          <div className="flex-1 overflow-auto bg-gray-100 flex flex-col items-center py-4 px-2">
            {lecture?.file_path && !pdfError ? (
              <Document
                file={`http://localhost:8000/uploads/${encodeURIComponent(lecture.file_path)}`}
                onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                onLoadError={() => setPdfError(true)}
                className="flex flex-col items-center gap-4"
              >
                <Page
                  pageNumber={pageNumber}
                  renderTextLayer={true}
                  renderAnnotationLayer={true}
                  scale={pdfScale}
                  className="shadow-lg rounded"
                />
              </Document>
            ) : pdfError ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
                <AlertCircle size={36} />
                <p className="text-sm">Could not load PDF</p>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                No PDF available
              </div>
            )}
          </div>

          {/* Page Controls */}
          <div className="flex items-center justify-center gap-4 py-3 border-t border-gray-100 flex-shrink-0 bg-white">
            <button
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber(p => p - 1)}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-sm font-medium disabled:opacity-40 transition-colors"
            >
              ← Prev
            </button>
            <span className="text-sm text-gray-500 font-medium">
              {pageNumber} / {numPages || '?'}
            </span>
            <button
              disabled={pageNumber >= numPages}
              onClick={() => setPageNumber(p => p + 1)}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-sm font-medium disabled:opacity-40 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>

        {/* Right Pane: AI Tools */}
        <div className="w-full lg:w-[380px] flex flex-col gap-4 flex-shrink-0">

          {/* CTA Button */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate(`/dashboard/quiz/${id}`)}
            className="w-full py-4 bg-gradient-to-br from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 text-white rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2.5 font-bold text-base"
          >
            <Play size={20} fill="white" />
            Start Practice Quiz
          </motion.button>

          {/* AI Tools Panel */}
          <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
            {/* Tabs */}
            <div className="flex border-b border-gray-100">
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold transition-colors ${
                    activeTab === tab.key
                      ? 'border-b-2 border-purple-600 text-purple-600 bg-purple-50/50'
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.15 }}
                >
                  {/* Summary Tab */}
                  {activeTab === 'summary' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 mb-3">
                        <BrainCircuit size={16} className="text-purple-500" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          AI-Generated Summary
                        </span>
                      </div>
                      {summaryLoading ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-xs text-purple-500 mb-4 animate-pulse">
                            <Loader2 size={14} className="animate-spin" />
                            Generating summary...
                          </div>
                          <SummarySkeleton />
                        </div>
                      ) : summary ? (
                        <div className="p-4 bg-purple-50 rounded-xl border border-purple-100 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                          {summary}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center text-center py-8 text-gray-400">
                          <Loader2 size={28} className="animate-spin mb-2 text-purple-300" />
                          <p className="text-sm font-medium">Summary is being generated</p>
                          <p className="text-xs mt-1">Check back in a few moments.</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Topics Tab */}
                  {activeTab === 'topics' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 mb-3">
                        <Layers size={16} className="text-purple-500" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          Topics Covered
                        </span>
                      </div>
                      {topics.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {topics.map((topic, i) => (
                            <motion.span
                              key={i}
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: i * 0.05 }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 border border-purple-100 text-purple-700 text-sm font-medium rounded-full"
                            >
                              <BookMarked size={12} />
                              {topic}
                            </motion.span>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center text-center py-8 text-gray-400">
                          <Layers size={28} className="mb-2 text-gray-200" />
                          <p className="text-sm font-medium">No topics extracted yet</p>
                          <p className="text-xs mt-1">Complete the quiz to see covered topics.</p>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LectureViewer;
