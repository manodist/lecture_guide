import React from 'react';
import { Upload, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface DragOverlayProps {
  isDragging: boolean;
}

export const DragOverlay: React.FC<DragOverlayProps> = ({ isDragging }) => (
  <AnimatePresence>
    {isDragging && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-indigo-600/20 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-10 pointer-events-none"
      >
        <div className="w-full h-full border-4 border-dashed border-indigo-400/50 rounded-[3rem] flex flex-col items-center justify-center bg-indigo-900/10 text-center">
          <div className="w-32 h-32 bg-indigo-500 rounded-full flex items-center justify-center shadow-2xl shadow-indigo-500/50 animate-bounce">
            <Upload size={64} className="text-white" />
          </div>
          <h3 className="mt-8 text-4xl font-black text-white tracking-widest uppercase italic">
            Drop to Analyze
          </h3>
          <p className="mt-4 text-indigo-200 text-lg font-bold">
            PDF, PPTX 파일을 여기에 놓아주세요
          </p>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

interface EmptyStateProps {
  onFileSelect: (file: File) => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ onFileSelect }) => (
  <motion.div
    key="empty-state"
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.95 }}
    className="h-full flex flex-col items-center justify-center text-center space-y-6"
  >
    <div className="relative">
      <div className="w-28 h-28 rounded-3xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 animate-pulse">
        <Upload size={48} className="text-indigo-400" />
      </div>
      <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-rose-500 rounded-full flex items-center justify-center border-4 border-[#0f172a]">
        <Sparkles size={16} className="text-white" />
      </div>
    </div>
    <div>
      <h3 className="text-2xl font-black tracking-tight">교재를 업로드해주세요</h3>
      <p className="text-slate-400 mt-2 font-medium max-w-sm mx-auto leading-relaxed">
        분석하고 싶은 PDF 또는 PPTX 파일을 드래그하여 드롭하시거나
        <br />
        아래 버튼을 클릭하여 첨부해주세요.
      </p>
    </div>
    <label className="group relative cursor-pointer px-10 py-5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl transition-all shadow-2xl shadow-indigo-600/40 font-black tracking-widest text-sm flex items-center gap-3 active:scale-95 text-white">
      <input
        type="file"
        className="hidden"
        accept=".pdf,.pptx"
        onChange={e => e.target.files?.[0] && onFileSelect(e.target.files[0])}
      />
      <Upload size={20} className="group-hover:-translate-y-1 transition-transform" />
      SELECT FILE
    </label>
  </motion.div>
);
interface FileUploadProps {
  isDragging: boolean;
  onFileSelect: (file: File) => void;
  showEmptyState?: boolean;
}

export const FileUpload: React.FC<FileUploadProps> = ({ isDragging, onFileSelect, showEmptyState = false }) => (
  <>
    <DragOverlay isDragging={isDragging} />
    {showEmptyState && <EmptyState onFileSelect={onFileSelect} />}
  </>
);
