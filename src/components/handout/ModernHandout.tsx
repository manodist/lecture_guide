import React, { useState, useCallback } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Printer,
    X,
    ZoomIn,
    ZoomOut,
    BookOpen,
    User,
    GraduationCap,
    ClipboardCheck
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { PageAnalysis } from '../../types';
import A4HandoutEngine from './A4/A4HandoutEngine';

interface ModernHandoutProps {
    analysis: PageAnalysis;
    currentPage: number;
    allAnalyses?: Record<number, PageAnalysis>;
    onClose: () => void;
    viewMode: 'student' | 'teacher';
    totalPages: number;
    getPageImage: (page: number) => Promise<string>;
}

const ModernHandout: React.FC<ModernHandoutProps> = ({
    analysis,
    currentPage: initialPage,
    allAnalyses,
    onClose,
    viewMode: initialViewMode
}) => {
    const [viewMode, setViewMode] = useState<'student' | 'teacher'>(initialViewMode);
    const [scale, setScale] = useState(0.8);

    // 분석된 페이지 번호 리스트 추출 및 정렬 (null 제외)
    const analyzedPageNumbers = Object.entries(allAnalyses || {})
        .filter(([, data]) => !!data)
        .map(([num]) => Number(num))
        .sort((a, b) => a - b);

    // 현재 선택된 페이지도 분석되었다면 목록에 포함 (이미 allAnalyses에 있을 수도 있음)
    if (analysis && !analyzedPageNumbers.includes(initialPage)) {
        analyzedPageNumbers.push(initialPage);
        analyzedPageNumbers.sort((a, b) => a - b);
    }

    // 현재 보고 있는 페이지의 인덱스 (리스트 기준)
    const [viewingIndex, setViewingIndex] = useState(() => {
        const idx = analyzedPageNumbers.indexOf(initialPage);
        return idx !== -1 ? idx : 0;
    });

    const handlePrint = useCallback(() => {
        window.print();
    }, []);

    const goToPrev = () => setViewingIndex(prev => Math.max(0, prev - 1));
    const goToNext = () => setViewingIndex(prev => Math.min(analyzedPageNumbers.length - 1, prev + 1));

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-950/98 backdrop-blur-2xl flex flex-col print-ready-container"
        >
            {/* 상단 통합 컨트롤러 */}
            <header className="h-24 bg-slate-900/40 border-b border-white/5 px-10 flex items-center justify-between shrink-0 no-print">
                <div className="flex items-center gap-8">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-2xl">
                            <BookOpen size={24} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-base font-black text-white tracking-[0.2em] uppercase leading-tight">Master Handout</h2>
                            <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest">A4 Printing Engine v2.0</p>
                        </div>
                    </div>

                    <div className="h-10 w-[1px] bg-white/10" />

                    <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/10">
                        <button
                            onClick={() => setViewMode('student')}
                            className={`px-5 py-2.5 rounded-xl transition-all flex items-center gap-2 text-[11px] font-black uppercase tracking-widest ${viewMode === 'student' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' : 'text-slate-400 hover:text-white'}`}
                        >
                            <User size={14} />
                            Student View
                        </button>
                        <button
                            onClick={() => setViewMode('teacher')}
                            className={`px-5 py-2.5 rounded-xl transition-all flex items-center gap-2 text-[11px] font-black uppercase tracking-widest ${viewMode === 'teacher' ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' : 'text-slate-400 hover:text-white'}`}
                        >
                            <GraduationCap size={14} />
                            Teacher View
                        </button>

                    </div>
                </div>

                {/* 페이지 네비게이션 컨트롤러 (신규) */}
                <div className="flex items-center gap-4 bg-white/5 px-6 py-2 rounded-2xl border border-white/10">
                    <button
                        onClick={goToPrev}
                        disabled={viewingIndex === 0}
                        className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        title="이전 페이지"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <div className="flex flex-col items-center min-w-[80px]">
                        <span className="text-[14px] font-black text-white italic">
                            PAGE {analyzedPageNumbers[viewingIndex]}
                        </span>
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                            {viewingIndex + 1} / {analyzedPageNumbers.length}
                        </span>
                    </div>
                    <button
                        onClick={goToNext}
                        disabled={viewingIndex === analyzedPageNumbers.length - 1}
                        className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        title="다음 페이지"
                    >
                        <ChevronRight size={20} />
                    </button>
                </div>

                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-2xl border border-white/10 print:hidden">
                        <button
                            onClick={() => setScale(s => Math.max(0.4, s - 0.1))}
                            className="p-1 text-slate-400 hover:text-white transition-colors"
                            title="Zoom Out"
                        >
                            <ZoomOut size={18} />
                        </button>
                        <span className="text-[12px] font-black text-white w-14 text-center tabular-nums">
                            {Math.round(scale * 100)}%
                        </span>
                        <button
                            onClick={() => setScale(s => Math.min(1.5, s + 0.1))}
                            className="p-1 text-slate-400 hover:text-white transition-colors"
                            title="Zoom In"
                        >
                            <ZoomIn size={18} />
                        </button>
                    </div>

                    <button
                        onClick={handlePrint}
                        className="px-8 py-3 bg-white hover:bg-slate-100 text-slate-950 rounded-2xl text-[11px] font-black tracking-[0.2em] flex items-center gap-3 transition-all shadow-2xl active:scale-95"
                    >
                        <Printer size={18} />
                        GENERATE PRINT
                    </button>

                    <button
                        onClick={onClose}
                        className="w-12 h-12 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-2xl flex items-center justify-center transition-all border border-white/10 group"
                        title="닫기"
                    >
                        <X size={24} className="group-hover:rotate-90 transition-transform" />
                    </button>
                </div>
            </header>

            {/* 메인 뷰어 영역 - 페이지 넘기기 방식 */}
            <main className="flex-1 overflow-auto p-16 scroll-thin flex flex-col items-center bg-slate-950/40 print:p-0 print:bg-white print:block print:static print:overflow-visible">
                <style dangerouslySetInnerHTML={{
                    __html: `
                    @media print {
                        @page {
                            size: A4 portrait;
                            margin: 0;
                        }
                        
                        * {
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }

                        .no-print { display: none !important; }

                        /* Hide absolute app shell elements */
                        .app-header, 
                        .app-footer, 
                        .app-main,
                        .pdf-viewer-container,
                        .analysis-canvas-container { 
                            display: none !important; 
                        }

                        /* Reset all containers to show the handout modal only */
                        html, body, #root, .app-container {
                            height: auto !important;
                            min-height: 0 !important;
                            overflow: visible !important;
                            position: static !important;
                            background: white !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            border: none !important;
                        }

                        .print-ready-container {
                            display: block !important;
                            position: static !important;
                            width: 210mm !important;
                            height: auto !important;
                            overflow: visible !important;
                            background: white !important;
                            margin: 0 auto !important;
                            padding: 0 !important;
                        }

                        /* Individual A4 Page styling for print */
                        .print-content {
                            display: flex !important;
                            flex-direction: column !important;
                            width: 210mm !important;
                            /* 1mm margin for safety from browser rounding errors */
                            height: 296mm !important; 
                            min-height: 296mm !important;
                            max-height: 296mm !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            position: relative !important;
                            overflow: hidden !important;
                            box-sizing: border-box !important;
                            border: none !important;
                            box-shadow: none !important;
                            /* Scale down slightly to ensure it fits within any browser's print margins */
                            transform: scale(0.99) !important;
                            transform-origin: top center !important;
                            opacity: 1 !important;
                            visibility: visible !important;
                        }

                        /* Page break only between pages, not after the last one */
                        .print-content:not(:last-child) {
                            page-break-after: always !important;
                            break-after: page !important;
                        }

                        .print-content:last-child {
                            page-break-after: auto !important;
                            break-after: auto !important;
                        }

                        /* Ensure handout sub-containers are visible */
                        .print-content * {
                            visibility: visible !important;
                        }
                    }
                `}} />


                {analyzedPageNumbers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-20 text-center space-y-6">
                        <div className="w-24 h-24 bg-white/5 rounded-[2.5rem] flex items-center justify-center border border-white/10 shadow-2xl">
                            <ClipboardCheck size={40} className="text-white/20" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter">No Worksheets Found</h3>
                            <p className="text-slate-400 text-sm font-medium">분석된 페이지가 없습니다. 교재를 먼저 분석해 주세요.</p>
                        </div>
                    </div>
                ) : (
                    analyzedPageNumbers.map((pageNum, idx) => (
                        <motion.div
                            key={pageNum}
                            className={`origin-top shadow-[0_80px_160px_-40px_rgba(0,0,0,0.6)] print:shadow-none print:transform-none print-content print:!m-0 print:!p-0 ${idx === viewingIndex ? 'block' : 'hidden print:block'}`}
                            animate={idx === viewingIndex ? {
                                scale,
                                opacity: 1,
                                x: 0,
                                rotate: 0
                            } : {}}
                            initial={idx === viewingIndex ? {
                                opacity: 0,
                                x: 100,
                                rotate: 2
                            } : {}}
                            transition={{
                                type: 'spring',
                                stiffness: 260,
                                damping: 20
                            }}
                        >
                            <A4HandoutEngine
                                analysis={(allAnalyses || {})[pageNum] || analysis!}
                                pageNumber={pageNum}
                                viewMode={viewMode}
                            />
                        </motion.div>
                    ))
                )}
            </main>

        </motion.div>
    );
};

export default ModernHandout;
