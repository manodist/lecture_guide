import { useState, useCallback } from 'react';
import type { PageAnalysis, ReferenceData } from '../types/index';
import { analyzePageWithAI } from '../lib/gemini';
import { useReference } from './useReference';

/**
 * [기능: AI 분석 엔진 커스텀 훅]
 * 이 훅은 교재 한 페이지 또는 여러 페이지를 AI에게 분석해달라고 요청하고, 
 * 그 결과를 실시간으로 보여주거나 저장하는 모든 '두뇌' 역할을 담당합니다.
 * 주니어 사원들은 이 훅이 어떻게 '상태'를 관리하고 '흐름'을 제어하는지 보면 좋습니다!
 */
export const useAiAnalysis = () => {
  // [상태 관리: 분석 결과 저장소]
  // { 1: {분석데이터}, 2: {분석데이터} } 처럼 페이지 번호를 열쇠(Key)로 해서 결과를 보관해요.
  const [analyses, setAnalyses] = useState<Record<number, PageAnalysis>>({});

  // [상태 관리: 타이핑 효과용 텍스트]
  // AI가 답변을 한 글자씩 보내줄 때, 화면에 실시간으로 '타이핑 중...' 처럼 보여주기 위해 사용합니다.
  const [streamingTexts, setStreamingTexts] = useState<Record<number, string>>({});

  // [상태 관리: 시스템 로그]
  // AI가 내부적으로 어떤 생각(Trace)을 하는지, 로딩은 잘 되는지 기록하는 비밀 장부예요.
  const [rawResponses, setRawResponses] = useState<Record<number, string>>({});

  // [상태 관리: 진행 상태 플래그]
  const [isAnalyzing, setIsAnalyzing] = useState(false); // 현재 한 페이지를 열심히 분석 중인가?
  const [isMasterAnalyzing, setIsMasterAnalyzing] = useState(false); // 여러 페이지를 한꺼번에 분석 중인가?
  const [analyzingProgress, setAnalyzingProgress] = useState(0); // 전체 중 몇 퍼센트나 완료됐나? (0~100)

  // [상태 관리: 학습 레퍼런스 및 에러]
  const [reference, setReference] = useState<ReferenceData | null>(null);
  const { references: learningReferences } = useReference(); // 서버에서 미리 학습된 지식 가이드를 가져옵니다.
  const [errors, setErrors] = useState<Record<number, string>>({}); // 페이지별로 혹시 문제가 생겼다면 그 내용을 적어둡니다.

  // [보조 기능: 잠깐 기다리기]
  // AI에게 너무 빨리 요청하면 화낼 수 있으니, 중간중간 '숨 고르기' 시간을 줄 때 씁니다.
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  /**
   * [메인 기능 1: 개별 페이지 분석]
   * 특정 페이지 번호를 주면, 해당 페이지의 텍스트와 이미지를 챙겨서 AI에게 다녀옵니다.
   */
  const analyzePage = useCallback(async (
    pageNumber: number,
    totalPages: number,
    getText: (page: number) => Promise<string>, // 페이지에서 글자를 뽑아오는 함수
    getImage: (page: number) => Promise<string>, // 페이지를 사진으로 찍어오는 함수
    force: boolean = false, // 이미 분석했어도 다시 강제로 할 건지?
    getPrevText?: (page: number) => Promise<string> // 앞 페이지 내용을 참고용으로 가져오기
  ) => {
    // 1. 이미 분석 중이거나, 이미 결과가 있는데 강제 분석이 아니면 '패스' 합니다. (똑똑한 절약!)
    if (isAnalyzing) return;
    if (!force && analyses[pageNumber]) return;

    setIsAnalyzing(true);
    // 분석 시작 전, 해당 페이지의 이전 기록들을 깨끗이 치워줍니다.
    setStreamingTexts(prev => ({ ...prev, [pageNumber]: '' }));
    setRawResponses(prev => ({ ...prev, [pageNumber]: '' }));
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[pageNumber];
      return newErrors;
    });

    // 시스템 창에 로그를 남기는 꼬마 조수 함수
    const appendRawLog = (message: string) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      const line = `[${hh}:${mm}:${ss}] ${message}\n`;
      setRawResponses(prev => ({
        ...prev,
        [pageNumber]: (prev[pageNumber] || '') + line
      }));
    };

    appendRawLog(`[ui] analysis requested for page ${pageNumber}`);
    console.log(`[useAiAnalysis] Starting analysis for page ${pageNumber}`);

    try {
      appendRawLog('[ui] loading page text/image/context...');
      // 2. [데이터 준비] 텍스트, 이미지, 그리고 앞선 2개 페이지의 맥락을 동시에 챙깁니다.
      // 병렬(Promise.all)로 처리해서 아주 빠르게 준비물을 챙길 수 있어요!
      const [text, image, prevPageText1, prevPageText2] = await Promise.all([
        getText(pageNumber),
        getImage(pageNumber),
        pageNumber > 1 && getPrevText ? getPrevText(pageNumber - 1) : Promise.resolve(''),
        pageNumber > 2 && getPrevText ? getPrevText(pageNumber - 2) : Promise.resolve('')
      ]);

      // AI가 앞뒤 문맥을 알 수 있도록 이전 페이지들 내용을 합쳐줍니다.
      const sourceContext = [
        pageNumber > 2 && prevPageText2 ? `[PAGE ${pageNumber - 2} SOURCE]\n${prevPageText2}` : '',
        pageNumber > 1 && prevPageText1 ? `[PAGE ${pageNumber - 1} SOURCE]\n${prevPageText1}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      appendRawLog(`[ui] input ready: text=${text.length}, image=${image ? 'yes' : 'no'}, context=${sourceContext.length}`);

      let streamBuffer = '';
      // 3. [AI 호출] 이제 진짜 AI(Gemini)에게 준비물을 건네주고 분석을 부탁합니다.
      const result = await analyzePageWithAI(
        text,
        pageNumber,
        totalPages,
        reference,
        image || undefined,
        sourceContext,
        (chunk) => {
          // AI가 말을 시작하면 한 글자씩 받아옵니다 (스트리밍).
          streamBuffer += chunk;
          setRawResponses(prev => ({
            ...prev,
            [pageNumber]: (prev[pageNumber] || '') + chunk
          }));
          // 타이핑 효과를 위해 단어 단위로 끊어서 화면에 보여줍니다.
          if (streamBuffer.includes(' ') || streamBuffer.includes('\n') || streamBuffer.length > 20) {
            setStreamingTexts(prev => ({
              ...prev,
              [pageNumber]: (prev[pageNumber] || '') + streamBuffer
            }));
            streamBuffer = '';
          }
        },
        (trace) => appendRawLog(trace), // AI의 내부 생각 과정을 기록
        learningReferences // 미리 학습된 지식 데이터
      );

      // 마지막 남은 텍스트까지 털어줍니다.
      if (streamBuffer) {
        setStreamingTexts(prev => ({
          ...prev,
          [pageNumber]: (prev[pageNumber] || '') + streamBuffer
        }));
      }

      // 4. [완료 및 검증] 분석 결과가 잘 왔는지 확인하고 저장소에 담습니다.
      if (!result) {
        appendRawLog('[ui] analysis returned null');
        throw new Error('AI 분석 결과가 비어있습니다.');
      } else {
        appendRawLog('[ui] analysis completed');
        setAnalyses(prev => ({ ...prev, [pageNumber]: result }));
        console.log(`[useAiAnalysis] Analysis completed for page ${pageNumber}`);
      }
    } catch (error: unknown) {
      // 5. [에러 처리] 혹시 AI가 아프거나 인터넷이 끊겼을 때의 대처법입니다.
      const errorMessage = error instanceof Error ? error.message : String(error);
      appendRawLog(`[ui] fatal error: ${errorMessage}`);
      console.error(`[useAiAnalysis] Fatal error analyzing page ${pageNumber}:`, error);

      setErrors(prev => ({ ...prev, [pageNumber]: errorMessage }));

      // 사용자에게 상황별로 친절하게 설명해줍니다.
      if (errorMessage.includes('429') || errorMessage.toLowerCase().includes('quota exceeded')) {
        alert('분석 실패: AI가 너무 바빠요 (API 한도 초과). 잠시 후 다시 시도해주세요.');
      } else if (/empty/i.test(errorMessage)) {
        alert('분석 실패: AI 응답이 비어있습니다. 다시 시도해볼까요?');
      }
    } finally {
      setIsAnalyzing(false); // 분석이 끝났음을 알립니다. (성공하든 실패하든)
    }
  }, [isAnalyzing, analyses, reference, learningReferences]);

  /**
   * [메인 기능 2: 마스터 분석 (대량 처리)]
   * "1번부터 10번 페이지까지 싹 다 분석해줘!" 라는 요청을 처리합니다.
   */
  const masterAnalyze = useCallback(async (
    totalPages: number,
    getPageText: (page: number) => Promise<string>,
    getPageImage: (page: number) => Promise<string>,
    getPrevText?: (page: number) => Promise<string>,
    selectedPages?: number[]
  ) => {
    if (isMasterAnalyzing) return;

    setIsMasterAnalyzing(true);
    setAnalyzingProgress(0);

    try {
      // [동시성 제어] AI에게 한꺼번에 100개를 물어보면 화를 내요. 
      // 그래서 '3개씩' 조를 짜서 차례대로 물어봅니다. (안전 제일!)
      const CONCURRENCY_LIMIT = 3;

      const pagesToAnalyze = selectedPages
        ? selectedPages.filter(p => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1).filter(page => !analyses[page]);

      if (pagesToAnalyze.length === 0) {
        setIsMasterAnalyzing(false);
        return;
      }

      let completedCount = 0;

      // 조별로 나누어서(Chunk) 분석을 진행합니다.
      for (let i = 0; i < pagesToAnalyze.length; i += CONCURRENCY_LIMIT) {
        const chunk = pagesToAnalyze.slice(i, i + CONCURRENCY_LIMIT);

        await Promise.all(chunk.map(async (pageNumber) => {
          await analyzePage(
            pageNumber,
            totalPages,
            getPageText,
            getPageImage,
            true,
            getPrevText
          );
          completedCount++;
          // 전체 중 얼마나 했는지 퍼센트를 계산해서 UI에 보여줍니다.
          setAnalyzingProgress(Math.round((completedCount / pagesToAnalyze.length) * 100));

          // 다음 조로 넘어가기 전에 0.5초 정도 쉬어줍니다 (API 서버 보호).
          if (completedCount < pagesToAnalyze.length) {
            await delay(500);
          }
        }));
      }

      setAnalyzingProgress(100);
    } catch (error) {
      console.error('[useAiAnalysis] Master analysis error:', error);
    } finally {
      setIsMasterAnalyzing(false);
      // 작업 완료 후 잠시 뒤에 진행바를 숨깁니다.
      setTimeout(() => setAnalyzingProgress(0), 1000);
    }
  }, [isMasterAnalyzing, analyses, analyzePage]);

  // 이 훅을 사용하는 컴포넌트에게 필요한 장비들을 챙겨서 돌려보냅니다.
  return {
    analyses,
    streamingTexts,
    rawResponses,
    errors,
    isAnalyzing,
    isMasterAnalyzing,
    analyzingProgress,
    reference,
    analyzePage,
    masterAnalyze,
    setReference
  };
};

