import React from 'react';
import type { PageAnalysis } from '../../../types';
import A4Header from './A4Header';
import A4Section from './A4Section';
import A4QuestionCard from './A4QuestionCard';

interface A4HandoutEngineProps {
    analysis: PageAnalysis;
    pageNumber: number;
    viewMode: 'student' | 'teacher';
}

const A4HandoutEngine: React.FC<A4HandoutEngineProps> = ({ analysis, pageNumber, viewMode }) => {
    const getDisplayTitle = () => {
        if (analysis.backgroundKnowledge?.title &&
            analysis.backgroundKnowledge.title !== '배경지식' &&
            analysis.backgroundKnowledge.title !== 'Background Knowledge') {
            return analysis.backgroundKnowledge.title;
        }

        switch (analysis.pageType) {
            case 'cover': return '교재 표지 및 도입';
            case 'topic-exploration': return '글감 찾기 및 아이디어 발상';
            case 'lesson-plan': return '수업 계획 및 단원 개관';
            case 'short-answer': return '독해 및 주관식 문제 풀이';
            case 'nonfiction': return '비문학 지문 읽기 및 독해';
            case 'summary': return '핵심 내용 요약 및 구조화';
            case 'poem': return '시 분석 및 감상';
            case 'havruta': return '하브루타 질문 중심 대화';
            case 'planning': return '글쓰기 계획 및 개요 작성';
            default:
                return analysis.summary.split('.')[0].slice(0, 40).trim() || '작품 핵심 탐구';
        }
    };

    return (
        <div className="w-[210mm] h-[297mm] bg-white p-[15mm] box-border shadow-2xl relative overflow-hidden font-inter text-[#0f172a] leading-normal flex flex-col print:shadow-none print:m-0 print:border-none">
            {/* 종이 질감 효과 (PDF 감성) */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.015] mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/paper-fibers.png')] print:hidden" />

            <A4Header
                title={getDisplayTitle()}
                pageNumber={pageNumber}
                viewMode={viewMode}
                pageType={analysis.pageType}
            />

            <div className="flex-1 flex flex-col min-h-0 space-y-[6mm] overflow-hidden relative">

                {viewMode === 'student' ? (
                    /* 학생 모드: 워크시트 중심 렌더링 */
                    <>

                        <A4Section title={analysis.pageType === 'topic-exploration' ? "생각 넓히기 활동" : "핵심 질문 및 해설"}>
                            <div className="space-y-[6mm]">
                                {analysis.questions.map((q, idx) => (
                                    <A4QuestionCard
                                        key={idx}
                                        index={idx + 1}
                                        question={q.question}
                                        answer={q.bestAnswer}
                                        insight={q.explanation}
                                    />
                                ))}
                            </div>
                        </A4Section>

                    </>
                ) : (
                    /* 선생님 모드: 상세 해석 및 가이드 중심 렌더링 */
                    <>
                        <A4Section title="">
                            <p className="text-[11pt] text-slate-700 leading-relaxed text-justify">
                                {analysis.lecturerGuide?.overview || analysis.summary}
                            </p>
                        </A4Section>

                        <A4Section title="핵심 개념">
                            <div className="flex gap-[4mm]">
                                {(analysis.studentWorksheet?.keyConcepts || analysis.keywords.slice(0, 4)).map((concept, idx) => (
                                    <div key={idx} className="flex-1 bg-slate-50 rounded-xl p-[4mm] border border-slate-100 flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                        <span className="text-[10pt] font-black text-slate-800">{concept}</span>
                                    </div>
                                ))}
                            </div>
                        </A4Section>


                        <A4Section title="지도 단계별 유의사항">
                            <div className="grid grid-cols-3 gap-[4mm]">
                                {(analysis.lecturerGuide?.steps || []).slice(0, 3).map((step, idx) => (
                                    <div key={idx} className="bg-slate-50 rounded-xl p-[3.5mm] border border-slate-200">
                                        <span className="text-[8pt] font-black text-indigo-500 uppercase tracking-widest block mb-1">{step.phase}</span>
                                        <p className="text-[9pt] font-bold text-slate-800 leading-tight mb-2">{step.instruction}</p>
                                        <div className="flex flex-wrap gap-1">
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </A4Section>


                        <A4Section title="핵심 강의 대본">
                            <div className="bg-indigo-900 rounded-xl p-[5mm] border border-indigo-800 shadow-lg relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-4 opacity-10">
                                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
                                </div>
                                <p className="text-[10pt] text-indigo-100 font-medium leading-relaxed italic relative z-10">
                                    "{analysis.instructorScript || analysis.lecturerGuide?.openingScript || '자료를 바탕으로 강의를 진행해 주세요.'}"
                                </p>
                            </div>
                        </A4Section>


                        {analysis.recommendedResources && analysis.recommendedResources.length > 0 && (
                            <A4Section title="추천 연계 자료">
                                <div className="grid grid-cols-2 gap-x-[6mm] gap-y-[2mm]">
                                    {analysis.recommendedResources.map((res, idx) => (
                                        <div key={idx} className="flex items-center gap-2 border-b border-slate-50 pb-1">
                                            <span className="text-[7pt] font-black px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded uppercase tracking-tighter shrink-0">
                                                {res.type || '자료'}
                                            </span>
                                            <span className="text-[9pt] font-bold text-slate-700 truncate">
                                                {res.title}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </A4Section>
                        )}
                    </>
                )}

                {/* 공통 섹션: 배경지식 (하단에 작게 배치) - STUDENT MODE ONLY */}
                {analysis.backgroundKnowledge && viewMode === 'student' && (
                    <div className="mt-[6mm] pt-[2mm] border-t border-slate-100">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            <h4 className="text-[9pt] font-black text-slate-500 uppercase tracking-widest">{analysis.backgroundKnowledge.title}</h4>
                        </div>
                        <p className="text-[9pt] text-slate-400 leading-relaxed text-left italic">{analysis.backgroundKnowledge.content}</p>
                    </div>
                )}
            </div>

            <footer className="mt-auto pt-[3mm] border-t border-slate-100 flex justify-between items-center text-slate-300 shrink-0 bg-white relative z-10">
                <span className="text-[7pt] font-bold uppercase tracking-[0.2em]">Deep Reading Education System</span>
                <span className="text-[7pt] font-black italic tracking-tighter">PAGE #0{pageNumber}</span>
            </footer>
        </div>
    );
};

export default A4HandoutEngine;
