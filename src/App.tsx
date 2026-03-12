import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Monitor,
  Sparkles,
  Download,
  Loader2,
  User,
  GraduationCap,
  ClipboardCheck
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

// Header and Footer removed for Zen layout
import { FileUpload } from './components/common/FileUpload';
import AnalysisCanvas from './components/analysis/AnalysisCanvas';
import PdfViewer from './components/pdf/PdfViewer';
import ReferenceUpload from './components/reference/ReferenceUpload';
import ModernHandout from './components/handout/ModernHandout';
import AnalysisRangeModal from './components/analysis/AnalysisRangeModal';

import { usePdfLoader } from './hooks/usePdfLoader';
import { useAiAnalysis } from './hooks/useAiAnalysis';
import { exportFullPdf } from './lib/pdfExport';
import { exportToPptx } from './lib/pptxExport';


const LectureGuideApp: React.FC = () => {
  const {
    file, pdfDoc, currentPage, totalPages, canvasRef,
    processFile, getPageText, getPageImage, goToPage, setCurrentPage
  } = usePdfLoader();

  const {
    analyses,
    streamingTexts,
    rawResponses,
    errors, // [NEW] Catch errors
    isAnalyzing,
    isMasterAnalyzing,
    analyzingProgress,
    reference,
    setReference,
    analyzePage,
    masterAnalyze,
  } = useAiAnalysis();


  const [isDragging, setIsDragging] = useState(false);
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isReferenceModalOpen, setIsReferenceModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'student' | 'teacher'>('student');
  const [splitPercent, setSplitPercent] = useState(50); // Right pane (PDF) width percentage
  const [isResizing, setIsResizing] = useState(false);
  const [pageInput, setPageInput] = useState<string>(currentPage.toString());
  const [zoomScale, setZoomScale] = useState(1.0);
  const [showHandoutView, setShowHandoutView] = useState(false);
  const [isRangeModalOpen, setIsRangeModalOpen] = useState(false);
  const dragCounter = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync splitPercent to CSS variable without using inline style on div
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.setProperty('--split-percent', `${splitPercent}%`);
      containerRef.current.style.setProperty('--analysis-width', isPresentationMode ? '100%' : `${100 - splitPercent}%`);
    }
  }, [splitPercent, isPresentationMode]);

  // 윈도우 전역에서 파일 드롭 시 브라우저가 파일을 여는 기본 동작 차단
  useEffect(() => {
    const preventDefault = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('dragover', preventDefault);
    window.addEventListener('drop', preventDefault);

    const handleError = (error: ErrorEvent) => {
      console.error('App Error:', error);
    };
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('dragover', preventDefault);
      window.removeEventListener('drop', preventDefault);
      window.removeEventListener('error', handleError);
    };
  }, []);

  // 파일 업로드 시 화면 비율을 50:50으로 초기화
  useEffect(() => {
    if (file) {
      setSplitPercent(50);
    }
  }, [file]);

  const startResizing = useCallback(() => {
    setIsResizing(true);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const newPercent = 100 - (e.clientX / window.innerWidth) * 100;
      const clampedPercent = Math.min(Math.max(newPercent, 20), 80);
      setSplitPercent(clampedPercent);
      document.documentElement.style.setProperty('--split-percent', `${clampedPercent}%`);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      // 포인터가 창 밖으로 나갔을 때도 해제되도록 추가
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // 페이지 이동 핸들러 및 입력창 연동
  useEffect(() => {
    setPageInput(currentPage.toString());
  }, [currentPage]);

  const handlePageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    setPageInput(e.target.value);
  };

  const commitPageChange = () => {
    const val = parseInt(pageInput);
    if (!isNaN(val) && val > 0 && val <= totalPages) {
      setCurrentPage(val);
    } else {
      setPageInput(currentPage.toString());
    }
  };

  const handlePageChange = useCallback((direction: 'prev' | 'next') => {
    goToPage(direction);
  }, [goToPage]);

  const getPageTextRef = useRef(getPageText);
  getPageTextRef.current = getPageText;
  const getPageImageRef = useRef(getPageImage);
  getPageImageRef.current = getPageImage;

  const handleMasterAnalysis = useCallback(() => {
    setIsRangeModalOpen(true);
  }, []);

  const startRangeAnalysis = useCallback((selectedPages: number[]) => {
    masterAnalyze(totalPages, getPageTextRef.current, getPageImageRef.current, getPageTextRef.current, selectedPages);
  }, [totalPages, masterAnalyze]);

  const handleExportPdf = useCallback(async () => {
    if (!file) return;
    setIsExporting(true);
    try {
      await exportFullPdf(analyses, pdfDoc, file.name);
    } catch (err) {
      console.error('PDF Export Error:', err);
    } finally {
      setIsExporting(false);
    }
  }, [file, analyses, pdfDoc]);

  // const { exportToPptxImages } = usePptxImageExport(); // Removed image export hook

  const handleExportPptx = useCallback(async () => {
    if (!file) return;
    setIsExporting(true);
    try {
      // Use the text-based export function with PDF document for images
      await exportToPptx(analyses, totalPages, pdfDoc, file.name);
    } catch (err) {
      console.error('PPTX Export Error:', err);
      alert('PPTX 생성 중 오류가 발생했습니다.');
    } finally {
      setIsExporting(false);
    }
  }, [file, analyses, totalPages, pdfDoc]);

  const currentAnalysis = analyses[currentPage];

  return (
    <div className="app-container" ref={containerRef} data-split-percent={splitPercent}>
      {/* Top Header Area with Navigation */}
      <motion.header
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="app-header w-full flex items-center px-0 overflow-hidden"
      >
        {/* Left Title Column */}
        <div
          className={`h-full flex items-center justify-center border-r border-white/5 px-4 transition-all duration-300 ${isPresentationMode ? 'analysis-title-column-full' : 'analysis-title-column'}`}
        >
          <div className="flex items-center gap-2">
            <ClipboardCheck size={12} className="text-indigo-400/50" />
            <span className="analysis-heading">ANALYSIS CANVAS</span>
          </div>
        </div>

        {/* Navigation (Always Centered) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div className="floating-nav pointer-events-auto">
            <div className="flex items-center gap-1.5 px-3 border-r border-white/10">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="view-mode-pill hover:bg-white/10 disabled:opacity-30"
                title="First Page"
              >
                <ChevronsLeft size={14} />
              </button>
              <button
                onClick={() => handlePageChange('prev')}
                disabled={currentPage === 1}
                className="view-mode-pill hover:bg-white/10 disabled:opacity-30"
                title="Previous Page"
              >
                <ChevronLeft size={14} />
              </button>
            </div>

            <div className="flex items-center gap-2 px-4 font-black italic text-[11px] tracking-tighter text-white/80">
              <span className="text-indigo-400 not-italic text-[10px] uppercase tracking-widest opacity-40 mr-1">Page</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInput}
                onChange={handlePageInputChange}
                onBlur={commitPageChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitPageChange();
                  if (e.key === 'Escape') setPageInput(currentPage.toString());
                }}
                onFocus={(e) => e.target.select()}
                className="w-14 h-8 bg-white/10 text-center rounded-lg border border-white/20 focus:outline-none focus:border-indigo-500 focus:bg-white/20 transition-all font-mono not-italic text-sm text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                aria-label="Current Page Number"
                title="Search Page"
              />
              <span className="text-white/20 ml-1">/</span> {totalPages}
            </div>

            <div className="flex items-center gap-1.5 px-3 border-l border-white/10">
              <button
                onClick={() => handlePageChange('next')}
                disabled={currentPage === totalPages}
                className="view-mode-pill hover:bg-white/10 disabled:opacity-30"
                title="Next Page"
              >
                <ChevronRight size={14} />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="view-mode-pill hover:bg-white/10 disabled:opacity-30"
                title="Last Page"
              >
                <ChevronsRight size={14} />
              </button>
              <div className="w-[1px] h-4 bg-white/10 mx-1" />
              <button
                onClick={() => setShowHandoutView(true)}
                className="p-2 rounded-xl text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition-all group/ws active:scale-90"
                title="워크시트 생성 및 관리"
              >
                <ClipboardCheck size={20} className="group-hover/ws:rotate-12 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      <main
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`app-main ${showHandoutView ? 'no-print' : ''}`}
      >
        {!file && (
          <FileUpload isDragging={isDragging} onFileSelect={processFile} />
        )}

        {/* Left Pane: Analysis */}
        <motion.div
          className={`zen-pane ${isResizing ? 'resizing' : ''} bg-slate-950/40 backdrop-blur-md left-pane`}
          style={{
            width: 'var(--analysis-width)',
            transition: isResizing ? 'none' : 'all 0.3s ease-in-out'
          }}
        >
          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            <AnalysisCanvas
              currentPage={currentPage}
              analysis={currentAnalysis}
              status={isAnalyzing ? 'analyzing' : currentAnalysis ? 'completed' : 'idle'}
              streamingText={streamingTexts[currentPage]}
              rawResponse={rawResponses[currentPage]}
              isAnalyzing={isAnalyzing}
              onAnalyzeCurrentPage={(force) => analyzePage(
                currentPage,
                totalPages,
                () => getPageText(currentPage),
                () => getPageImage(currentPage),
                force,
                getPageText
              )}
              viewMode={viewMode}
              hasFile={!!file}
              onFileSelect={processFile}
              zoomScale={zoomScale}
              errorMessage={errors[currentPage]}
            />
          </div>
        </motion.div>

        {/* Resizer Divider */}
        {!isPresentationMode && (
          <div
            className={`zen-divider ${isResizing ? 'active' : ''}`}
            onMouseDown={startResizing}
          >
            <div className="zen-divider-handle">
              <div className="w-0.5 h-6 bg-white/20 rounded-full" />
            </div>
          </div>
        )}

        {/* Right Pane: PDF Viewer */}
        <motion.div
          className={`zen-pane ${isResizing ? 'resizing' : ''} bg-slate-950/20 backdrop-blur-sm right-pane min-h-0 ${isPresentationMode ? '!w-0 !p-0 opacity-0 pointer-events-none overflow-hidden' : ''}`}
          style={{
            width: isPresentationMode ? '0%' : 'var(--split-percent)',
            transition: isResizing ? 'none' : 'all 0.3s ease-in-out'
          }}
        >
          <PdfViewer
            file={file}
            currentPage={currentPage}
            totalPages={totalPages}
            canvasRef={canvasRef}
            zoomScale={zoomScale}
          />
        </motion.div>
      </main>

      {/* Footer Controls */}
      <motion.footer
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="app-footer"
      >
        <div className="floating-controls group">
          <div className="view-mode-pill">
            <button
              onClick={() => setViewMode('student')}
              className={`p-1.5 rounded-full transition-all ${viewMode === 'student' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-500 hover:text-slate-300'}`}
              title="Student View"
            >
              <User size={16} />
            </button>
            <button
              onClick={() => setViewMode('teacher')}
              className={`p-1.5 rounded-full transition-all ${viewMode === 'teacher' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'text-slate-500 hover:text-slate-300'}`}
              title="Teacher View"
            >
              <GraduationCap size={16} />
            </button>
          </div>

          <div className="w-[1px] h-6 bg-white/10 mx-1" />

          <button
            onClick={() => setIsPresentationMode(!isPresentationMode)}
            className={`control-btn-secondary ${isPresentationMode ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' : ''}`}
            title={isPresentationMode ? 'Exit Presentation Mode' : 'Presentation Mode'}
          >
            <Monitor size={16} />
            <span className="hidden sm:inline">{isPresentationMode ? 'Exit Full' : 'Full View'}</span>
          </button>

          <div className="w-[1px] h-6 bg-white/10 mx-1" />

          {!isMasterAnalyzing ? (
            <button
              onClick={handleMasterAnalysis}
              className="control-btn-primary"
              title="Start Master AI Analysis"
            >
              <Sparkles size={16} className="text-yellow-300" />
              <span className="hidden sm:inline">Master Analyze</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-black/40 px-2 py-1 rounded-lg border border-white/10 whitespace-nowrap min-w-fit">
              <span className="text-[9px] font-black text-rose-400 uppercase tracking-tight">AI Thinking {analyzingProgress}%</span>
              <Loader2 size={14} className="animate-spin text-rose-500" />
            </div>
          )}

          <div className="w-[1px] h-6 bg-white/10 mx-1" />

          <button
            onClick={handleExportPdf}
            disabled={isExporting}
            className="control-btn-secondary disabled:opacity-50"
            title="Export as PDF"
          >
            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            <span className="hidden sm:inline">PDF</span>
          </button>

          <button
            onClick={handleExportPptx}
            disabled={isExporting}
            className="control-btn-secondary disabled:opacity-50"
            title="Export as PowerPoint"
          >
            <Sparkles size={16} />
            <span className="hidden sm:inline">PPTX</span>
          </button>

          <div className="w-[1px] h-6 bg-white/10 mx-1" />

          <div className="flex items-center gap-2 px-3">
            <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Zoom</span>
            <input
              type="range"
              min="0.5"
              max="2.5"
              step="0.1"
              value={zoomScale}
              onChange={(e) => setZoomScale(parseFloat(e.target.value))}
              className="w-24 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              title={`Zoom: ${Math.round(zoomScale * 100)}%`}
            />
            <span className="text-[9px] font-mono text-indigo-400 w-8">{Math.round(zoomScale * 100)}%</span>
          </div>

        </div>
      </motion.footer>

      {/* Reference Modal */}
      <ReferenceUpload
        isOpen={isReferenceModalOpen}
        onClose={() => setIsReferenceModalOpen(false)}
        currentReference={reference}
        onSetReference={setReference}
      />

      <AnalysisRangeModal
        isOpen={isRangeModalOpen}
        onClose={() => setIsRangeModalOpen(false)}
        totalPages={totalPages}
        onConfirm={startRangeAnalysis}
      />

      <AnimatePresence>
        {showHandoutView && (
          <ModernHandout
            analysis={analyses[currentPage]!}
            currentPage={currentPage}
            allAnalyses={analyses}
            totalPages={totalPages}
            getPageImage={getPageImage}
            onClose={() => setShowHandoutView(false)}
            viewMode={viewMode}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default LectureGuideApp;
