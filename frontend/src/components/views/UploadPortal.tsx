import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, File, CheckCircle, X, AlertCircle, RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import usePageTitle from '../../hooks/usePageTitle';

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';

const UploadPortal = () => {
  usePageTitle('Upload Lecture');
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFileSelection(dropped);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) handleFileSelection(selected);
  };

  const handleFileSelection = (selectedFile: File) => {
    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Only PDF files are accepted. Please select a valid PDF.');
      setStatus('error');
      return;
    }
    if (selectedFile.size > 50 * 1024 * 1024) {
      setErrorMsg('File size exceeds 50 MB. Please upload a smaller file.');
      setStatus('error');
      return;
    }
    setFile(selectedFile);
    setStatus('idle');
    setProgress(0);
    setErrorMsg('');
  };

  const uploadFile = async () => {
    if (!file) return;
    setStatus('uploading');
    setProgress(0);
    setErrorMsg('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', file.name.replace(/\.[^/.]+$/, ''));

    try {
      axios.defaults.withCredentials = true;
      await axios.post('http://localhost:8000/lectures/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(Math.min(pct, 90));
          }
        },
      });

      setProgress(100);
      setStatus('success');

      setTimeout(() => navigate('/dashboard'), 2000);
    } catch (err: any) {
      console.error('Upload failed', err);
      const detail = err.response?.data?.detail;
      setErrorMsg(
        typeof detail === 'string'
          ? detail
          : 'Upload failed. Please check your connection and try again.'
      );
      setStatus('error');
    }
  };

  const resetState = () => {
    setFile(null);
    setStatus('idle');
    setProgress(0);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const isActive = status === 'uploading' || status === 'success';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto space-y-8 mt-6"
    >
      {/* Header */}
      <header className="text-center space-y-2">
        <div className="inline-flex items-center justify-center p-3 bg-purple-50 rounded-2xl mb-2">
          <Sparkles size={28} className="text-purple-600" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Upload Lecture Material</h1>
        <p className="text-gray-500 max-w-md mx-auto">
          Upload your PDF and our AI will automatically generate a summary and practice quiz.
        </p>
      </header>

      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative overflow-hidden border-2 border-dashed rounded-2xl transition-all duration-300 flex flex-col items-center justify-center p-12 min-h-[320px] ${
          isDragging
            ? 'border-purple-500 bg-purple-50 scale-[1.01]'
            : status === 'error'
            ? 'border-red-300 bg-red-50'
            : status === 'success'
            ? 'border-emerald-400 bg-emerald-50'
            : 'border-gray-200 bg-white hover:border-purple-400 hover:bg-gray-50'
        }`}
      >
        <AnimatePresence mode="wait">
          {/* Empty state */}
          {!file && status !== 'error' && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex flex-col items-center text-center space-y-4"
            >
              <motion.div
                animate={isDragging ? { scale: 1.1, y: -4 } : { scale: 1, y: 0 }}
                className="p-5 bg-purple-100 text-purple-600 rounded-2xl"
              >
                <UploadCloud size={42} />
              </motion.div>
              <div>
                <p className="text-lg font-semibold text-gray-800">
                  {isDragging ? 'Drop your file here!' : 'Drag & Drop your PDF here'}
                </p>
                <p className="text-sm text-gray-400 mt-1">or browse to select a file</p>
              </div>
              <label className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl cursor-pointer transition-colors shadow-sm">
                Browse Files
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              <p className="text-xs text-gray-400">PDF only · Max 50 MB</p>
            </motion.div>
          )}

          {/* Error state (no file / bad file) */}
          {status === 'error' && !file && (
            <motion.div
              key="file-error-nofile"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex flex-col items-center text-center space-y-4"
            >
              <div className="p-4 bg-red-100 text-red-500 rounded-2xl">
                <AlertCircle size={36} />
              </div>
              <p className="text-red-600 font-semibold">{errorMsg}</p>
              <button
                onClick={resetState}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold rounded-xl transition-colors border border-red-200"
              >
                <RefreshCw size={15} /> Try Again
              </button>
            </motion.div>
          )}

          {/* File selected / uploading / success / upload error */}
          {file && (
            <motion.div
              key="file-card"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="w-full max-w-md space-y-4"
            >
              {/* File info */}
              <div className="flex items-center gap-4 bg-white border border-gray-100 rounded-xl p-4 shadow-sm relative">
                <div className={`p-3 rounded-xl ${
                  status === 'success' ? 'bg-emerald-100 text-emerald-600' :
                  status === 'error' ? 'bg-red-100 text-red-500' :
                  'bg-indigo-50 text-indigo-600'
                }`}>
                  {status === 'success'
                    ? <CheckCircle size={24} />
                    : status === 'error'
                    ? <AlertCircle size={24} />
                    : <File size={24} />
                  }
                </div>
                <div className="overflow-hidden flex-1">
                  <p className="text-sm font-semibold text-gray-800 truncate">{file.name}</p>
                  <p className="text-xs text-gray-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                {status === 'idle' && (
                  <button
                    onClick={resetState}
                    className="p-1.5 text-gray-300 hover:text-red-400 transition-colors rounded-lg"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>

              {/* Progress bar (uploading / success) */}
              {(status === 'uploading' || status === 'success') && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className={status === 'success' ? 'text-emerald-600' : 'text-purple-600'}>
                      {status === 'success' ? '✓ Upload complete — redirecting…' : 'Uploading & processing…'}
                    </span>
                    <span className="text-gray-500">{progress}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ ease: 'linear' }}
                      className={`h-full rounded-full ${
                        status === 'success'
                          ? 'bg-emerald-500'
                          : 'bg-gradient-to-r from-purple-500 to-indigo-500'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Error message for upload failure */}
              {status === 'error' && errorMsg && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-xl">
                  <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-red-600 font-medium">{errorMsg}</p>
                </div>
              )}

              {/* Action buttons */}
              {status === 'idle' && (
                <button
                  onClick={uploadFile}
                  className="w-full py-3 bg-gradient-to-br from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg"
                >
                  Process Document with AI
                </button>
              )}

              {status === 'error' && (
                <div className="flex gap-3">
                  <button
                    onClick={resetState}
                    className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold rounded-xl transition-colors text-sm"
                  >
                    Choose Different File
                  </button>
                  <button
                    onClick={uploadFile}
                    className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw size={15} /> Retry
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drag overlay glow */}
        {isDragging && (
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.12)_0%,transparent_70%)]" />
        )}
      </div>

      {/* Tips */}
      <div className="grid grid-cols-3 gap-4 text-center text-sm">
        {[
          { emoji: '📝', title: 'Smart Summary', desc: 'Key points extracted automatically' },
          { emoji: '🧠', title: 'AI Quiz', desc: 'Practice questions generated for you' },
          { emoji: '📊', title: 'Weak Topics', desc: 'Identify gaps after your quiz' },
        ].map((tip, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.07 }}
            className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm"
          >
            <p className="text-2xl mb-1.5">{tip.emoji}</p>
            <p className="font-semibold text-gray-800">{tip.title}</p>
            <p className="text-xs text-gray-400 mt-0.5">{tip.desc}</p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

export default UploadPortal;
