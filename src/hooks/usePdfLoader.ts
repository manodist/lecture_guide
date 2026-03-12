import { useState, useRef, useEffect, useCallback } from 'react';
import * as pdfjs from 'pdfjs-dist';

// PDF.js 워커 설정 (PDF를 읽을 때 고용하는 '보이지 않는 일꾼'이에요)
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

/**
 * [기능: PDF 파일 로더 및 렌더러]
 * 사용자가 올린 PDF 파일을 읽어서 화면에 그림처럼 보여주고, 
 * AI 분석을 위해 글자(Text)와 이미지(Image)를 추출해주는 역할을 합니다.
 */
export function usePdfLoader() {
  const [file, setFile] = useState<File | null>(null); // 현재 선택된 파일
  const [pdfDoc, setPdfDoc] = useState<pdfjs.PDFDocumentProxy | null>(null); // 불러온 PDF 문서 객체
  const [currentPage, setCurrentPage] = useState(1); // 지금 보고 있는 페이지 번호
  const [totalPages, setTotalPages] = useState(0); // 전체 페이지 수

  // [강조: 캔버스 참조] 화면에 PDF를 그릴 도화지(Canvas)를 가리킵니다.
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjs.RenderTask | null>(null); // 현재 그림을 그리는 중인 작업

  // [기능: 캐시(저장소)] 한번 읽은 글자와 이미지는 다시 읽지 않게 메모리에 저장해둬요. (속도 향상!)
  const textCache = useRef<Record<number, string>>({});
  const imageCache = useRef<Record<number, string>>({});

  /**
   * [파일 처리기] 사용자가 파일을 선택하면 이 함수가 실행되어 PDF를 분석 준비 상태로 만듭니다.
   */
  const processFile = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    textCache.current = {}; // 새 파일을 부를 때는 기존 기억을 싹 지워요.
    imageCache.current = {};

    // PPTX 파일인 경우 (임시 처리)
    if (selectedFile.name.toLowerCase().endsWith('.pptx')) {
      setTotalPages(10);
      setCurrentPage(1);
      return;
    }

    // PDF 파일을 읽어서 컴퓨터가 이해할 수 있는 데이터로 바꿉니다.
    const reader = new FileReader();
    reader.onload = async () => {
      const typedArray = new Uint8Array(reader.result as ArrayBuffer);
      try {
        const loadingTask = pdfjs.getDocument(typedArray);
        const pdf = await loadingTask.promise;
        setPdfDoc(pdf);
        setTotalPages(pdf.numPages);
        setCurrentPage(1);
      } catch (error) {
        console.error('Error loading PDF:', error);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  }, []);

  /**
   * [페이지 렌더링 엔진] 페이지 번호가 바뀌거나 문서가 로드되면 캔버스에 그림을 그립니다.
   */
  useEffect(() => {
    let activeRenderTask: pdfjs.RenderTask | null = null;

    const renderPage = async () => {
      if (pdfDoc && canvasRef.current) {
        try {
          // 이전 페이지를 그리는 중이었다면 취소합니다 (새 페이지를 빨리 보여주기 위해!)
          if (renderTaskRef.current) {
            renderTaskRef.current.cancel();
          }

          const page = await pdfDoc.getPage(currentPage);
          const viewport = page.getViewport({ scale: 1.5 }); // 화면에 선명하게 보이도록 1.5배 크게 그려요.
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            // 도화지에 그림을 그리기 시작합니다.
            const renderTask = page.render({ canvasContext: context, viewport });
            activeRenderTask = renderTask;
            renderTaskRef.current = renderTask;

            try {
              await renderTask.promise;
              if (activeRenderTask === renderTask) {
                renderTaskRef.current = null;
              }
            } catch (err: unknown) {
              // 그리는 도중에 사용자가 페이지를 넘기면 생기는 예외는 조용히 넘어갑니다.
              if (err && typeof err === 'object' && 'name' in err && err.name === 'RenderingCancelledException') {
                // Task was cancelled, which is expected during fast navigation.
              } else {
                console.error('Render task promise error:', err);
              }
            }
          }
        } catch (err) {
          if (err && typeof err === 'object' && 'name' in err && err.name === 'RenderingCancelledException') {
            // Document was destroyed or navigation occurred.
          } else {
            console.error('Rendering error:', err);
          }
        }
      }
    };
    renderPage();

    return () => {
      if (activeRenderTask) {
        activeRenderTask.cancel();
      }
    };
  }, [pdfDoc, currentPage]);

  /**
   * [비서 기능: 글자 뽑아오기] 
   * AI가 읽을 수 있도록 PDF 페이지에서 텍스트만 쏙쏙 뽑아오는 함수입니다.
   */
  const getPageText = useCallback(async (pageNumber: number): Promise<string> => {
    if (!pdfDoc) return '';
    if (textCache.current[pageNumber]) return textCache.current[pageNumber]; // 이미 뽑은 적 있다면 바로 반환!

    try {
      const page = await pdfDoc.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const text = textContent.items
        .map((item: unknown) => {
          if (item && typeof item === 'object' && 'str' in item) {
            return (item as { str: string }).str;
          }
          return '';
        })
        .join(' ');
      textCache.current[pageNumber] = text;
      return text;
    } catch {
      return '';
    }
  }, [pdfDoc]);

  /**
   * [비서 기능: 이미지로 캡처하기]
   * AI가 그림이나 도표를 볼 수 있도록 페이지를 JPEG 이미지로 찍어서 전달해줍니다.
   */
  const getPageImage = useCallback(async (pageNumber: number): Promise<string> => {
    if (!pdfDoc) return '';
    if (imageCache.current[pageNumber]) return imageCache.current[pageNumber];

    try {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.0 }); // 분석용 이미지는 원래 크기로!
      const canvas = document.createElement('canvas'); // 눈에 보이지 않는 임시 도화지에 그려요.
      const context = canvas.getContext('2d');
      if (!context) return '';
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      await page.render({ canvasContext: context, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8); // JPEG 형식의 글자로 바꿉니다.
      imageCache.current[pageNumber] = dataUrl;
      return dataUrl;
    } catch {
      return '';
    }
  }, [pdfDoc]);

  /**
   * [페이지 이동 버튼] 다음 페이지, 이전 페이지로 넘어갈 때 사용합니다.
   */
  const goToPage = useCallback((direction: 'prev' | 'next') => {
    setCurrentPage(prev =>
      direction === 'next'
        ? Math.min(prev + 1, totalPages)
        : Math.max(prev - 1, 1)
    );
  }, [totalPages]);

  // 이 가방에는 PDF를 다루는 데 필요한 모든 연장이 들어있어요!
  return {
    file,
    pdfDoc,
    currentPage,
    totalPages,
    canvasRef,
    processFile,
    getPageText,
    getPageImage,
    goToPage,
    setCurrentPage,
  };
}

