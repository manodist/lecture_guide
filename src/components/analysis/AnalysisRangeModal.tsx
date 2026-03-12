import React, { useState } from 'react';
import { X, Sparkles, AlertCircle } from 'lucide-react';

/**
 * [AnalysisRangeModal 컴포넌트]
 * 사용자가 AI 분석을 진행할 때 '몇 페이지부터 몇 페이지까지' 할지 
 * 범위를 설정하는 팝업창(모달)입니다.
 
 * 이 화면은 AI에게 "여기서부터 여기까지 읽어줘!"라고 명령하는 '범위 설정 창'이에요.
 * 숫자를 넣고 '분석 시작'을 누르면 AI가 일을 시작하도록 신호를 보낸답니다.
 */
interface AnalysisRangeModalProps {
    // [다른 곳에서 넘겨받는 옵션들]
    isOpen: boolean;    // 지금 이 창이 화면에 보이고 있나요?
    onClose: () => void; // '취소'나 'X'를 눌러서 창을 닫을 때 부르는 약속
    onConfirm: (pages: number[]) => void; // '분석 시작'을 눌러서 최종 확정했을 때 부르는 약속
    totalPages: number; // 전체 페이지가 몇 쪽인지 알아야 범위를 넘지 않겠죠?
}

const AnalysisRangeModal: React.FC<AnalysisRangeModalProps> = ({ isOpen, onClose, onConfirm, totalPages }) => {
    // [상태 관리 (보관함)]
    // 사용자가 입력 칸에 적은 텍스트를 담아둬요 (기본값: 1-전체쪽수)
    const [rangeInput, setRangeInput] = useState(`1-${totalPages}`);
    // 숫자를 잘못 적었을 때 "다시 적어주세요!"라고 알려줄 에러 메시지를 담아요.
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    // [기능: 페이지 번호 해석기]
    // "1-5, 8" 처럼 적힌 글자를 [1, 2, 3, 4, 5, 8] 처럼 컴퓨터가 알 수 있는 숫자 목록으로 바꿔줍니다.
    const parsePages = (input: string): number[] => {
        const pages = new Set<number>();
        const parts = input.split(',').map(p => p.trim());

        for (const part of parts) {
            // "1-5" 처럼 중간에 줄표(-)가 있는 경우
            if (part.includes('-')) {
                const [start, end] = part.split('-').map(Num => parseInt(Num.trim(), 10));
                if (isNaN(start) || isNaN(end)) throw new Error('올바른 범위를 입력해주세요 (예: 1-5)');
                const s = Math.min(start, end);
                const e = Math.max(start, end);
                for (let i = s; i <= e; i++) {
                    if (i >= 1 && i <= totalPages) pages.add(i);
                }
            } else {
                // "8" 처럼 숫자 하나만 있는 경우
                const num = parseInt(part, 10);
                if (isNaN(num)) throw new Error('올바른 페이지 번호를 입력해주세요 (예: 1, 3, 5)');
                if (num >= 1 && num <= totalPages) pages.add(num);
            }
        }

        const result = Array.from(pages).sort((a, b) => a - b);
        if (result.length === 0) throw new Error('분석할 페이지가 없습니다.');
        return result;
    };

    const handleConfirm = () => {
        try {
            const selectedPages = parsePages(rangeInput);
            onConfirm(selectedPages);
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : '잘못된 입력입니다.');
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-md animate-in fade-in duration-300">
            {/* Background Decorative Glows */}
            <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-purple-500/20 rounded-full blur-[100px] -z-10 animate-pulse" />
            <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-indigo-500/20 rounded-full blur-[100px] -z-10 animate-pulse" />

            <div className="bg-slate-900/80 backdrop-blur-2xl rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] w-full max-w-md overflow-hidden border border-white/20 animate-in zoom-in-95 duration-300 flex flex-col relative">
                {/* Glass Header */}
                <div className="p-8 pb-4 relative overflow-hidden bg-white/5">
                    <button
                        onClick={onClose}
                        className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-all z-20 group"
                        title="Close"
                    >
                        <X size={18} className="group-hover:rotate-90 transition-transform duration-300" />
                    </button>

                    <div className="flex flex-col gap-4 relative z-10">
                        <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-purple-500/30">
                            <Sparkles size={28} className="text-white animate-pulse" />
                        </div>
                        <div>
                            <h3 className="text-2xl font-black text-white tracking-tight mb-1">
                                마스터 <span className="text-purple-400">AI</span> 분석 범위
                            </h3>
                            <p className="text-white/50 text-xs font-medium uppercase tracking-widest">
                                AI Intelligence Processing Range
                            </p>
                        </div>
                    </div>
                </div>

                {/* Form Body */}
                <div className="px-8 pb-10 flex flex-col">
                    <div className="space-y-6">
                        <div className="group">
                            <div className="flex justify-between items-end mb-3 px-1">
                                <label className="text-sm font-bold text-white/80 group-focus-within:text-purple-400 transition-colors">
                                    페이지 선택 <span className="text-[10px] opacity-40 ml-1">최대 {totalPages}P</span>
                                </label>
                                <div className="text-[10px] font-black text-white/30 tracking-tighter uppercase">
                                    Page Selection
                                </div>
                            </div>

                            <div className="relative">
                                <input
                                    type="text"
                                    value={rangeInput}
                                    onChange={(e) => {
                                        setRangeInput(e.target.value);
                                        setError(null);
                                    }}
                                    placeholder="예: 1-5, 8, 10-12"
                                    className={`w-full px-6 py-4 rounded-2xl bg-white/5 border text-lg font-bold transition-all transition-duration-300 outline-none ${error
                                        ? 'border-rose-500/50 bg-rose-500/5 text-rose-200 focus:ring-4 focus:ring-rose-500/10'
                                        : 'border-white/10 focus:border-purple-500/50 focus:bg-white/10 text-white placeholder:text-white/20 focus:ring-4 focus:ring-purple-500/10 shadow-inner'
                                        }`}
                                    autoFocus
                                />

                                {/* Visual Accent */}
                                <div className={`absolute bottom-0 left-6 right-6 h-[2px] rounded-full blur-[1px] transition-opacity duration-300 ${error ? 'bg-rose-500/50' : 'bg-purple-500/30 opacity-0 group-focus-within:opacity-100'}`} />
                            </div>

                            {error ? (
                                <div className="flex items-center gap-2 mt-3 px-1 text-rose-400 text-xs font-bold animate-in slide-in-from-top-1">
                                    <div className="w-4 h-4 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
                                        <AlertCircle size={10} />
                                    </div>
                                    <span>{error}</span>
                                </div>
                            ) : (
                                <div className="mt-4 flex gap-4 text-[10px] font-medium text-white/30 uppercase tracking-widest whitespace-nowrap">
                                    <span className="flex items-center gap-1"><div className="w-1 h-1 rounded-full bg-purple-500" /> 하이픈(-)으로 범위 입력</span>
                                    <span className="flex items-center gap-1"><div className="w-1 h-1 rounded-full bg-indigo-500" /> 콤마(,)로 여러 페이지 입력</span>
                                </div>
                            )}
                        </div>

                        <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/10">
                            <p className="text-[11px] text-purple-200/60 leading-relaxed font-medium">
                                <span className="text-purple-400 font-black mr-1">안내:</span>
                                이미 분석된 페이지를 입력하시면 <span className="text-white/80 underline decoration-purple-500/50 decoration-2 underline-offset-2">새로운 AI 모델</span>로 재분석하여 데이터를 업데이트합니다.
                            </p>
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                onClick={onClose}
                                className="flex-1 py-4 px-6 rounded-2xl bg-white/5 border border-white/5 text-white/60 font-black text-xs uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all active:scale-[0.98]"
                            >
                                취소
                            </button>
                            <button
                                onClick={handleConfirm}
                                className="flex-[2] py-4 px-8 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-xs uppercase tracking-[0.2em] shadow-[0_8px_32px_-8px_rgba(139,92,246,0.5)] hover:shadow-[0_12px_48px_-8px_rgba(139,92,246,0.6)] hover:-translate-y-1 transition-all active:scale-[0.96] flex items-center justify-center gap-2"
                                title="분석 시작"
                            >
                                분석 시작 🚀
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AnalysisRangeModal;
