import React from 'react';

interface A4QuestionCardProps {
    index: number;
    question: string;
    answer?: string;
    insight?: string;
}

const A4QuestionCard: React.FC<A4QuestionCardProps> = ({ index, question, answer, insight }) => {
    return (
        <div className="mb-[1.5mm] group">
            {/* 질문 영역 */}
            <div className="flex gap-[2mm] mb-[0.5mm]">
                <span className="text-indigo-500 font-[900] text-[12pt] opacity-50 tabular-nums">
                    {String(index).padStart(2, '0')}
                </span>
                <p className="text-[12pt] font-[900] text-slate-800 leading-snug">
                    {question.replace(/^\s*\d+\s*[.)]\s*/, '').trim()}
                </p>
            </div>

            {/* 답안 영역 (logic check) */}
            {answer && (
                <div className="ml-[8mm] mb-[0.5mm] p-[1.5mm] bg-indigo-50/50 rounded-xl border border-indigo-100/50 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500/30" />
                    <div className="text-[10pt] font-[700] text-indigo-700 leading-relaxed">
                        {answer}
                    </div>
                </div>
            )}

            {/* 인사이트 영역 (logic check) */}
            {insight && (
                <div className="ml-[8mm] p-[1.5mm] bg-slate-50 rounded-xl border border-slate-200/60 flex flex-col gap-1.5">
                    <div className="text-[9pt] text-slate-600 pl-[1mm] leading-relaxed italic">
                        {insight}
                    </div>
                </div>
            )}
        </div>
    );
};

export default A4QuestionCard;
