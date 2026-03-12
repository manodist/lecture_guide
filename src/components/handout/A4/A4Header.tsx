import React from 'react';

interface A4HeaderProps {
    title: string;
    pageNumber: number;
    viewMode: 'student' | 'teacher';
    pageType?: string;
}

const A4Header: React.FC<A4HeaderProps> = ({ title, pageNumber, viewMode, pageType }) => {
    const getPageTypeLabel = (type: string) => {
        switch (type) {
            case 'poem': return '운문 문학(시/가사) 분석 및 감상';
            case 'short-answer': return '독해 및 주관식 문제 풀이';
            case 'nonfiction': return '비문학 지문 읽기 및 독해';
            case 'havruta': return '하브루타 질문 중심 대화';
            case 'topic-exploration': return '글감 찾기 및 아이디어 발상';
            case 'planning': return '글쓰기 계획 및 개요 작성';
            case 'cover': return '교재 표지 및 학습 안내';
            case 'lesson-plan': return '단원 학습 목표 및 수업 구조 안내';
            case 'summary': return '핵심 내용 요약 및 구조화';
            default: return '지문 분석 및 핵심 탐구';
        }
    };

    return (
        <header className="flex justify-between items-end border-b-[2px] border-indigo-500 pb-[2mm] mb-[5mm] shrink-0">
            <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded text-[7pt] font-black text-white bg-indigo-500 uppercase tracking-widest leading-none">
                        {getPageTypeLabel(pageType || 'general')}
                    </span>
                    <h1 className="text-[9pt] font-[800] text-indigo-400 leading-none m-0 uppercase tracking-tighter">
                        {viewMode === 'student' ? 'Learning Asset' : 'Teaching Guide'}
                    </h1>
                </div>
                <div className="text-[14pt] font-[900] text-slate-800 leading-tight">
                    {title}
                </div>
            </div>
            <div className="text-[9pt] text-slate-500 font-bold uppercase tracking-wider mb-[0.5mm]">
                PAGE {pageNumber} | {viewMode === 'student' ? 'STUDENT' : 'TEACHER'} HANDOUT
            </div>
        </header>
    );
};

export default A4Header;
