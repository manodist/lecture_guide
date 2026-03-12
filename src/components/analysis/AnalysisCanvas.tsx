import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  RefreshCw,
  Terminal,
  X,
  BookOpen,
  BrainCircuit,
  Upload
} from 'lucide-react';
import type { PageAnalysis } from '../../types';
import A4HandoutEngine from '../handout/A4/A4HandoutEngine';

/**
 * [AnalysisCanvas 컴포넌트]
 * 이 컴포넌트는 AI 분석 결과를 시뮬레이션하고, 분석된 데이터를 바탕으로
 * 실제 학습 활동지(A4 Handout)를 화면에 그려주는 핵심 엔진입니다.
 
 * 이 파일은 우리 시스템의 '도화지'와 같아요! 
 * AI가 분석한 내용을 예쁘게 정리해서 A4 용지 모양으로 보여주는 역할을 하죠.
 * 분석 중일 때는 '분석 중'이라는 애니메이션을 보여주고, 완료되면 멋진 활동지로 변신한답니다.
 * 
 * 주요 기능:
 * 1. 교재 분석 대기 상태(Standby) 표시 - "아직 분석 전이에요!"
 * 2. AI 분석 진행 중 애니메이션 및 스트리밍 텍스트 표시 - "지금 분석하고 있어요!"
 * 3. 분석 완료 후 A4 규격의 결과물 렌더링 - "짠! 완성된 활동지예요!"
 * 4. RAW 데이터 확인을 위한 인사이트 패널 제공 - "AI가 내부적으로 어떤 생각을 했는지 보여줘요."
 */

interface AnalysisCanvasProps {
  // [전달받은 정보함(Props)] - 다른 곳에서 이 컴포넌트를 사용할 때 넘겨주는 데이터들이에요.
  currentPage: number;          // 현재 보고 있는 교재 페이지 번호
  analysis: PageAnalysis | null; // AI가 분석한 데이터 결과물 (분석 전엔 비어있어요)
  status: 'idle' | 'analyzing' | 'completed' | 'error'; // 현재 분석 상태 (대기/분석중/완료/에러)
  isAnalyzing: boolean;         // 지금 분석 돌아가고 있나요? (바쁜지 확인!)
  streamingText?: string;       // AI가 실시간으로 답변을 타이핑하는 것 같은 효과를 주는 글자들
  rawResponse?: string;         // AI가 보낸 가공되지 않은 '쌩' 데이터 (개발자용)
  onAnalyzeCurrentPage: (force?: boolean) => void; // "분석 시작!" 버튼을 눌렀을 때 실행될 약속
  viewMode: 'student' | 'teacher'; // 학생용으로 보여줄지, 선생님용으로 보여줄지 결정
  hasFile: boolean;             // 업로드된 파일이 있는지 확인
  onFileSelect: (file: File) => void; // 새로운 파일을 선택했을 때 실행될 약속
  zoomScale: number;            // 사용자가 조절한 돋보기(확대) 비율
  isEmbedded?: boolean;         // 이 화면이 다른 곳에 쏙 들어가 있는 형태인지 확인
  errorMessage?: string;        // 뭔가 잘못됐을 때 보여줄 빨간 메시지
}

const AnalysisCanvas: React.FC<AnalysisCanvasProps> = ({
  currentPage,
  analysis,
  streamingText = '',
  rawResponse = '',
  isAnalyzing,
  onAnalyzeCurrentPage,
  viewMode,
  hasFile,
  onFileSelect,
  zoomScale,
  isEmbedded,
  errorMessage
}) => {
  // [상태 관리 (데이터 보관함)] - 화면에서 바뀌는 정보들을 저장해두는 곳이에요.
  // 1. 인사이트 패널(개발자용 검은 화면)이 열려있는지 닫혀있는지 저장해요.
  const [isInsightOpen, setIsInsightOpen] = useState(false);
  // 2. 화면 크기에 맞춰서 A4지가 얼마나 커져야 할지 계산된 값을 저장해요.
  const [scale, setScale] = useState(1);

  // [참조 관리 (요소 집게)] - 화면상의 특정 구역을 직접 가리킬 때 사용해요.
  const containerRef = useRef<HTMLDivElement>(null); // 전체 바깥 테두리
  const streamContainerRef = useRef<HTMLDivElement>(null); // AI가 글자 쓰는 구역
  const jsonContainerRef = useRef<HTMLDivElement>(null); // 복잡한 데이터가 나오는 구역

  // [기능: 자동 스크롤 (자동으로 화면 내리기)]
  // AI가 답변을 한 줄씩 작성할 때, 새 글자가 나오면 자동으로 화면을 끝까지 내려줍니다.
  // (우리가 카톡방에서 아래로 계속 내려가는 것과 같아요!)
  useEffect(() => {
    if (streamContainerRef.current) {
      streamContainerRef.current.scrollTop = streamContainerRef.current.scrollHeight;
    }
  }, [streamingText]);

  useEffect(() => {
    if (jsonContainerRef.current) {
      jsonContainerRef.current.scrollTop = jsonContainerRef.current.scrollHeight;
    }
  }, [rawResponse]);

  // [기능: 스마트 스케일링 (자동 크기 맞춤)]
  // 사용자의 모니터가 크든 작든, A4 용지 디자인이 예쁘게 꽉 차도록 알아서 크기를 늘리거나 줄입니다.
  // 이 기능 덕분에 어떤 화면에서도 활동지가 깨지지 않고 잘 보입니다!
  useEffect(() => {
    const calculateScale = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth;
      const a4WidthPx = 794; // A4 용지의 표준 픽셀 넓이 (한뼘 정도의 크기)

      // 전체 너비의 90% 정도만 차지하게 해서 여유를 둡니다.
      const baseScale = (containerWidth * 0.9) / a4WidthPx;

      // 계산된 기본 크기에 사용자가 직접 조절한 '돋보기 비율'을 한 번 더 곱해줍니다.
      setScale(baseScale * zoomScale);
    };

    calculateScale(); // 시작할 때 한번 계산!
    window.addEventListener('resize', calculateScale); // 창 크기를 조절할 때마다 다시 계산!

    // 화면 구역이 바뀌는 걸 지켜보다가 바뀌면 바로 반영해요.
    const resizeObserver = new ResizeObserver(calculateScale);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', calculateScale);
      resizeObserver.disconnect();
    };
  }, [analysis, viewMode, isAnalyzing, zoomScale]);

  // [기능: 디자인 규칙(CSS 변수) 전달]
  // 자바스크립트에서 계산한 크기(scale)를 디자인(CSS) 영역에 전달해줍니다.
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.setProperty('--zoom-scale', zoomScale.toString());
      containerRef.current.style.setProperty('--result-scale', scale.toString());
    }
  }, [zoomScale, scale]);

  // [예외 처리: 파일이 없을 때]
  if (!hasFile) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 bg-slate-950/20 backdrop-blur-3xl min-h-0 w-full overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full border border-white/10 p-12 rounded-[3.5rem] bg-slate-900/40 backdrop-blur-3xl flex flex-col items-center text-center space-y-8 shadow-2xl"
        >
          {/* 파일 업로드 중앙 아이콘 */}
          <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 rounded-[2.5rem] flex items-center justify-center shadow-2xl relative group cursor-pointer" onClick={() => (document.getElementById('file-upload') as HTMLInputElement)?.click()}>
            <Upload size={40} className="text-white group-hover:-translate-y-1 transition-transform" />
          </div>
          <div className="space-y-4">
            <h2 className="text-4xl font-black text-white tracking-tighter uppercase italic leading-none">Deep Reading System</h2>
            <p className="text-slate-300 font-medium text-lg leading-relaxed">학습 교재를 선택하거나 파일을 드래그하여 업로드하세요.</p>
          </div>
          <label className="group relative cursor-pointer px-12 py-5 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-white rounded-2xl font-black tracking-[0.2em] text-xs transition-all hover:scale-105 active:scale-95 shadow-2xl">
            <input id="file-upload" type="file" className="hidden" accept=".pdf,.pptx" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }} />
            <span>SELECT FILE</span>
          </label>
        </motion.div>
      </div>
    );
  }

  // [메인 렌더링 영역]
  return (
    <div className={`relative group/canvas w-full h-full flex flex-col items-center overflow-hidden ${isEmbedded ? 'p-0' : ''}`}>
      <div ref={containerRef} className="w-full h-full overflow-auto scroll-thin relative flex flex-col items-center py-8">

        {/* 분석 데이터가 없을 때 (대기 혹은 분석 중) */}
        {!analysis ? (
          <div className="w-full flex-1 flex flex-col items-center">
            {isAnalyzing ? (
              /* [분석 중 화면] 프리미엄 스캔 애니메이션과 스트리밍 텍스트가 표시됩니다. */
              <div className="analysis-standby-card">
                <div className="absolute inset-0 pointer-events-none opacity-[0.02] mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/paper-fibers.png')]" />

                <header className="flex justify-between items-start border-b-2 border-indigo-500 pb-6 mb-8 shrink-0 relative z-10 opacity-50 p-[8%] pb-0 mb-0 border-none">
                  <div className="space-y-1 w-full border-b-2 border-indigo-500 pb-6">
                    <h1 className="text-3xl font-[900] text-indigo-600 tracking-tighter uppercase leading-none">
                      Deep Reading Analysis
                    </h1>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] pt-1">Standby Mode</p>
                  </div>
                </header>

                <div className="flex-1 p-[8%] py-4 relative z-10">
                  <div className="relative w-full h-full bg-slate-50/80 backdrop-blur-sm rounded-3xl border border-slate-200/60 p-8 overflow-hidden">
                    <div className="flex items-center gap-2.5 text-indigo-600 mb-6">
                      <Sparkles size={18} className="animate-pulse" />
                      <span className="text-[11px] font-black uppercase tracking-[0.2em]">Analyzing Engine Running...</span>
                    </div>
                    <div className="prose prose-slate max-w-none">
                      <p className="text-lg font-bold text-slate-800 leading-[1.8] whitespace-pre-wrap italic">
                        {streamingText || "AI 분석가가 교재의 문맥을 읽고 학습 로드맵을 설계하고 있습니다..."}
                      </p>
                    </div>

                    {/* 레이저 스캔 효과 */}
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-indigo-500/30 z-20 animate-scan" />
                  </div>
                </div>

                <footer className="mt-auto pt-6 border-t border-slate-100 flex justify-between items-center bg-white shrink-0 relative z-10 opacity-50 p-[8%] pt-0 mt-0">
                  <div className="flex items-center gap-2">
                    <BookOpen size={12} className="text-slate-300" />
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Deep Reading Education System</span>
                  </div>
                  <span className="text-[10px] font-black text-slate-200 italic tracking-widest uppercase">Deep Reading</span>
                </footer>
              </div>
            ) : (
              /* [분석 대기 화면] 분석 시작 버튼이 중앙에 표시됩니다. */
              <div className="analysis-standby-card">
                <div className="absolute inset-0 pointer-events-none opacity-[0.02] mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/paper-fibers.png')]" />

                <header className="w-full flex justify-between items-start border-b-2 border-indigo-500 pb-6 mb-8 shrink-0 relative z-10 opacity-50 p-[8%] pb-0 mb-0 border-none">
                  <div className="space-y-1 text-left w-full border-b-2 border-indigo-500 pb-6">
                    <h1 className="text-3xl font-[900] text-indigo-600 tracking-tighter uppercase leading-none">
                      Deep Reading Engine
                    </h1>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] pt-1">Standby Mode</p>
                  </div>
                </header>

                <div className="flex-1 flex flex-col items-center justify-center relative z-10">
                  <BrainCircuit size={64} className="text-indigo-400 opacity-20 mb-6" />
                  <h3 className="text-2xl font-black mb-4 text-slate-800/80 uppercase tracking-widest leading-none">Analysis Standby</h3>
                  <p className="text-slate-500 font-bold mb-8">해당 페이지를 분석할 준비가 되었습니다.</p>
                  <button
                    onClick={() => onAnalyzeCurrentPage()}
                    className="px-12 py-5 bg-slate-950 text-white rounded-2xl font-black tracking-[0.2em] hover:scale-105 active:scale-95 transition-all shadow-xl"
                  >
                    START ANALYSIS
                  </button>
                </div>

                <footer className="w-full mt-auto pt-6 border-t border-slate-100 flex justify-between items-center bg-white shrink-0 relative z-10 opacity-50 p-[8%] pt-0 mt-0">
                  <div className="flex items-center gap-2">
                    <BookOpen size={12} className="text-slate-300" />
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Deep Reading Education System</span>
                  </div>
                  <span className="text-[10px] font-black text-slate-200 italic tracking-widest uppercase">Deep Reading</span>
                </footer>
              </div>
            )}
          </div>
        ) : (
          /* [분석 완료 화면] 최종적인 A4 규격의 리포트가 렌더링됩니다. */
          <div className="analysis-result-card">
            <div className="print-content w-full h-full">
              <A4HandoutEngine
                analysis={analysis}
                pageNumber={currentPage}
                viewMode={viewMode}
              />
            </div>
          </div>
        )}
      </div>

      {/* 우측 하단 플로팅 컨트롤 (콘텐츠 확인, 재분석 등) */}
      {!isEmbedded && (
        <div className="fixed bottom-12 right-12 z-[120] flex flex-col gap-4 opacity-0 group-hover/canvas:opacity-100 transition-opacity duration-300">
          <button
            onClick={() => setIsInsightOpen(true)}
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xl transition-all border ${isInsightOpen ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'}`}
            title="Raw AI Insight"
          >
            <Terminal size={22} />
          </button>

          <button
            onClick={() => onAnalyzeCurrentPage(true)}
            className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-2xl text-slate-400 hover:text-indigo-600 border border-slate-100 transition-all hover:scale-110"
            title="Re-analyze Page"
          >
            <RefreshCw size={22} className={isAnalyzing ? 'animate-spin' : ''} />
          </button>
        </div>
      )}

      {/* [AI 인사이트 패널] AI가 내부적으로 어떤 생각을 하고 데이터가 어떻게 오가는지 보여줍니다. */}
      <AnimatePresence>
        {isInsightOpen && (
          <motion.div
            initial={{ opacity: 0, x: 400 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 400 }}
            className="fixed right-0 top-0 bottom-0 w-96 bg-slate-950/95 backdrop-blur-3xl z-[200] border-l border-white/10 shadow-3xl p-8 flex flex-col"
          >
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${errorMessage ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500 animate-pulse'}`} />
                <h3 className="text-white font-black text-sm uppercase tracking-widest">AI Raw Insight</h3>
              </div>
              <button onClick={() => setIsInsightOpen(false)} className="text-slate-400 hover:text-white transition-colors" aria-label="Close raw insight panel">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col space-y-4 custom-scrollbar pr-1">

              {/* 1. 시스템 활동 로그 (시뮬레이션 로그) */}
              <section className="flex-shrink-0 flex flex-col space-y-2 h-[120px] min-h-[120px]">
                <h4 className="flex-shrink-0 text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal size={12} />
                    시스템 활동 로그
                  </div>
                  {isAnalyzing && !errorMessage && (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                </h4>
                <div className="flex-1 bg-black/50 rounded-xl border border-white/5 font-mono text-[9px] text-emerald-500/70 min-h-0 overflow-hidden relative">
                  <LogSimulator isActive={isAnalyzing} errorMessage={errorMessage} />
                </div>
              </section>

              {/* 2. AI 분석 데이터 (JSON) - 실제 개발자가 분석 내용을 확인할 때 씁니다. */}
              <section className="flex-shrink-0 flex flex-col space-y-2 h-[432px]">
                <h4 className="flex-shrink-0 text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                  AI 분석 데이터 (JSON)
                </h4>
                <div className="relative flex-1 bg-black/80 rounded-xl border border-white/5 font-mono text-[10px] text-slate-400 leading-relaxed overflow-hidden flex flex-col">
                  <div ref={jsonContainerRef} className="flex-1 overflow-auto p-4 custom-scrollbar">
                    <pre className="whitespace-pre-wrap font-mono text-xs">
                      {rawResponse || <span className="text-white/10 italic">대기 중...</span>}
                    </pre>
                  </div>
                </div>
              </section>

              {/* 3. 추출된 핵심 키워드 */}
              <section className="flex-shrink-0 flex flex-col space-y-2 min-h-[6rem]">
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  추출된 핵심 키워드
                </h4>
                <div className="flex-1 overflow-auto custom-scrollbar bg-white/5 rounded-xl p-3 border border-white/5 relative">
                  <div className="flex flex-wrap gap-1.5">
                    {analysis?.keywords.map((kw, i) => (
                      <span key={i} className="text-[9px] bg-white/5 border border-white/10 rounded px-2 py-1 text-slate-300">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * [LogSimulator]
 * 시스템 활동 로그를 마치 영화 '매트릭스'처럼 실시간으로 흘러가게 보여주는 시각적 효과 컴포넌트입니다.
 * 비개발자에게도 시스템이 열심히 일하고 있다는 느낌을 줍니다.
 */
type LogSimulatorProps = {
  isActive: boolean;
  errorMessage?: string;
};

const LogSimulator: React.FC<LogSimulatorProps> = ({ isActive, errorMessage }) => {
  const [logs, setLogs] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastErrorRef = useRef<string | undefined>(undefined);

  // 에러 발생 시 로그에 즉각 표시
  useEffect(() => {
    if (errorMessage && errorMessage !== lastErrorRef.current) {
      lastErrorRef.current = errorMessage;
      setTimeout(() => {
        setLogs(prev => [...prev, `[ERROR] ${errorMessage}`, `[SYSTEM] Process terminated due to error.`]);
      }, 0);
    } else if (!errorMessage) {
      lastErrorRef.current = undefined;
    }
  }, [errorMessage]);

  // 분석 중일 때 가상의 시스템 문구들을 랜덤하게 생성하여 뿌려줍니다.
  useEffect(() => {
    if (!isActive || errorMessage) return;

    const messages = [
      "Tokenizing input stream...",
      "Vectorizing context window...",
      "Optimizing attention mechanism...",
      "Analysing semantic structure...",
      "Extracting key entities...",
      "Generating layout parameters...",
      "Synthesizing summary...",
      "Validating output format...",
      "Connecting to knowledge base...",
      "Processing natural language query..."
    ];

    const interval = setInterval(() => {
      const msg = messages[Math.floor(Math.random() * messages.length)];
      const time = new Date().toISOString().split('T')[1].slice(0, 8);
      setLogs(prev => [...prev, `[${time}] ${msg}`]);
    }, 150);
    return () => clearInterval(interval);
  }, [isActive, errorMessage]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div ref={scrollRef} className="absolute inset-0 p-3 overflow-y-auto custom-scrollbar flex flex-col gap-0.5 scroll-smooth">
      {logs.map((log, i) => {
        const isError = log.includes('[ERROR]');
        return (
          <div key={i} className={`transition-opacity break-all ${isError ? 'opacity-100 font-bold' : 'opacity-80'}`}>
            <span className={`mr-2 shrink-0 ${isError ? 'text-rose-500' : 'text-emerald-700'}`}>{'>'}</span>
            <span className={isError ? 'text-rose-400' : ''}>{log}</span>
          </div>
        );
      })}
      {logs.length === 0 && <span className="text-emerald-900/50">System ready. Waiting for tasks...</span>}
    </div>
  );
};

export default AnalysisCanvas;
