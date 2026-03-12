import React, { useState } from 'react';
import { X, Upload, BookOpen, FileText, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import * as pdfjs from 'pdfjs-dist';
import type { ReferenceData } from '../../types';

// pdf.js가 PDF 파일을 읽는 동안 사용할 웹 워커의 CDN 주소를 지정합니다.
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

// PDF에서 텍스트를 한 페이지씩 추출해서 이어 붙이는 헬퍼 함수
async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument(new Uint8Array(arrayBuffer)).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => {
        const i = item as Record<string, unknown>;
        return typeof i.str === 'string' ? i.str : '';
      })
      .join(' ');
    if (text.trim()) pages.push(`-- ${i} of ${pdf.numPages} --\n${text}`);
  }
  return pages.join('\n\n');
}

interface ReferenceUploadProps {
  isOpen: boolean;
  onClose: () => void;
  currentReference: ReferenceData | null;
  onSetReference: (ref: ReferenceData | null) => void;
}

const ReferenceUpload: React.FC<ReferenceUploadProps> = ({
  isOpen,
  onClose,
  currentReference,
  onSetReference,
}) => {
  const [textInput, setTextInput] = useState(currentReference?.content || '');
  const [refName, setRefName] = useState(currentReference?.name || '');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');

  // 업로딩된 파일을 읽고 변환한 텍스트를 편집 상태에 채웁니다.
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name.toLowerCase();
    setIsLoading(true);

    try {
      let text = '';

      if (fileName.endsWith('.pdf')) {
        setLoadingMsg(`PDF 텍스트 추출 중... (${file.name})`);
        text = await extractTextFromPdf(file);
      } else {
        // txt, md, csv 등 텍스트 파일
        text = await file.text();
      }

      setTextInput(text);
      setRefName(file.name.replace(/\.[^/.]+$/, ''));
    } catch (err) {
      console.error('파일 읽기 오류:', err);
      alert('파일을 읽는 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
      setLoadingMsg('');
    }
  };

  // 입력된 텍스트가 있으면 객체로 전달, 없으면 참조 초기화 후 모달 닫기
  const handleSave = () => {
    if (textInput.trim()) {
      onSetReference({ name: refName || '사용자 레퍼런스', content: textInput });
    } else {
      onSetReference(null);
    }
    onClose();
  };



  // 모달 애니메이션과 업로드/입력 인터페이스를 렌더링합니다.
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="ReferenceUpload-root fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 no-print bg-black/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="bg-white/95 backdrop-blur-2xl rounded-[2.5rem] shadow-[0_32px_128px_-16px_rgba(0,0,0,0.3)] w-full max-w-4xl overflow-hidden border border-white/20 flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BookOpen size={24} className="text-indigo-400" />
                <div>
                  <h2 className="text-lg font-black text-white">강의 레퍼런스 설정</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    AI 분석의 품질을 높이는 참고 자료를 설정하세요
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                title="닫기"
                aria-label="닫기"
              >
                <X size={18} className="text-slate-400" />
              </button>
            </div>

            {/* 본문 */}
            <div className="p-6 flex-1 overflow-y-auto space-y-5 scrollbar-hide">
              {/* 현재 상태 */}
              {currentReference && (
                <div className="flex items-center gap-3 p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                  <FileText size={18} className="text-emerald-400" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-emerald-300">
                      현재 레퍼런스: {currentReference.name}
                    </p>
                    <p className="text-xs text-emerald-400/60">
                      {currentReference.content.length}자
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onSetReference(null);
                      setTextInput('');
                      setRefName('');
                    }}
                    className="px-3 py-1 text-xs bg-red-500/20 text-red-300 rounded-lg hover:bg-red-500/30 transition-colors"
                  >
                    제거
                  </button>
                </div>
              )}

              {/* 이름 입력 */}
              <input
                type="text"
                value={refName}
                onChange={e => setRefName(e.target.value)}
                placeholder="레퍼런스 이름 (예: 흥부전 강의안 가이드)"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50"
              />

              {/* 텍스트 입력 */}
              <textarea
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                placeholder="강의 가이드 레퍼런스 텍스트를 입력하거나 파일을 업로드하세요...&#10;&#10;예시: 작품 개관, 주요 테마, 질문 예시, 배경지식 등"
                className="w-full h-60 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 resize-none"
              />

              {/* 로딩 상태 */}
              {isLoading && (
                <div className="flex items-center gap-3 p-4 bg-indigo-500/10 rounded-xl border border-indigo-500/20">
                  <Loader2 size={18} className="text-indigo-400 animate-spin" />
                  <p className="text-sm font-bold text-indigo-300">{loadingMsg}</p>
                </div>
              )}

              {/* 버튼들 */}
              <div className="flex gap-3">
                <label className={`flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-sm font-bold text-slate-300 cursor-pointer transition-colors ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}>
                  <Upload size={16} />
                  파일 업로드
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.txt,.md,.csv"
                    onChange={handleFileUpload}
                    disabled={isLoading}
                  />
                </label>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                PDF, TXT, MD 파일을 업로드하면 자동으로 텍스트를 추출합니다.
                레퍼런스를 설정하면 AI가 해당 자료를 참고하여 수업 커리큘럼에 맞는 맞춤형 분석을 제공합니다.
              </p>
            </div>

            {/* 하단 버튼 */}
            <div className="p-6 border-t border-white/10 flex justify-end gap-3">
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-bold text-slate-400 transition-colors"
                title="취소"
              >
                취소
              </button>
              <button
                onClick={handleSave}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-sm font-bold text-white shadow-lg shadow-indigo-600/30 active:scale-95 transition-all"
                title="저장"
              >
                저장
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ReferenceUpload;
