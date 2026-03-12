import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { PageAnalysis } from '../types';
import * as pdfjs from 'pdfjs-dist';

async function getPageImageData(
  pdf: pdfjs.PDFDocumentProxy,
  pageNumber: number
): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return '';
  canvas.height = viewport.height;
  canvas.width = viewport.width;
  await page.render({ canvasContext: context, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * html2canvas를 사용하여 분석 내용을 캡처합니다.
 * 한글 폰트 문제를 해결하기 위해 텍스트 직접 입력 대신 이미지 캡처 방식을 사용합니다.
 */
async function captureAnalysisContent(
  analysis: PageAnalysis,
  pageNumber: number,
  viewMode: 'student' | 'teacher'
): Promise<string> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '210mm';
  container.style.minHeight = '297mm';
  container.style.background = 'white';
  container.style.padding = '20mm';
  container.style.boxSizing = 'border-box';
  container.style.fontFamily = "'Inter', sans-serif";

  // 기본 스타일 주입
  const style = document.createElement('style');
  style.innerHTML = `
    .pdf-export-container { color: #0f172a; line-height: 1.5; }
    .header { border-bottom: 2px solid #6366f1; margin-bottom: 10mm; padding-bottom: 3mm; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 12pt; font-weight: 900; color: #6366f1; margin: 0; }
    .page-info { font-size: 10pt; color: #64748b; font-weight: bold; }
    .section-title { font-size: 12pt; font-weight: 900; color: #1e293b; margin: 8mm 0 4mm 0; border-left: 4px solid #6366f1; padding-left: 3mm; }
    .content-box { background: #f8fafc; border-radius: 8px; padding: 5mm; margin-bottom: 5mm; border: 1px solid #e2e8f0; }
    .summary { font-size: 11pt; color: #334155; font-weight: 500; font-style: italic; border-left: 2px solid #e2e8f0; padding-left: 4mm; }
    .q-card { margin-bottom: 6mm; }
    .q-text { font-size: 12pt; font-weight: 900; color: #1e293b; margin-bottom: 2mm; display: flex; gap: 3mm; }
    .a-text { font-size: 11pt; font-weight: 700; color: #4338ca; margin-left: 8mm; margin-bottom: 2mm; }
    .insight-text { font-size: 9pt; color: #64748b; margin-left: 8mm; border-left: 1px solid #dee2e6; padding-left: 3mm; }
    .badge { background: #e0e7ff; color: #4338ca; font-size: 8pt; font-weight: 900; padding: 1mm 2mm; border-radius: 4px; margin-right: 2mm; text-transform: uppercase; }
  `;
  container.appendChild(style);

  // 한글 매핑
  const PAGE_TYPE_MAP: Record<string, string> = {
    'general': '',
    'poem': '운문 문학',
    'short-answer': '주관식 문제',
    'nonfiction': '비문학 지문',
    'havruta': '하브루타',
    'topic-exploration': '글감 탐구',
    'planning': '글쓰기 기획',
    'cover': '표지',
    'lesson-plan': '수업 계획',
    'summary': '요약 구조화',
  };
  const koreanType = PAGE_TYPE_MAP[analysis.pageType.toLowerCase()] || analysis.pageType;
  const typeLabel = (koreanType && !['general'].includes(analysis.pageType.toLowerCase())) ? `[${koreanType}] ` : '';
  const handoutType = viewMode === 'student' ? '학생용 자료' : '교사용 가이드';

  const inner = document.createElement('div');
  inner.className = 'pdf-export-container';

  // 헤더
  inner.innerHTML = `
    <div class="header">
      <h1 class="title">${typeLabel}${analysis.explanationStrategy.coreConcept || '핵심 요약'}</h1>
      <div class="page-info">PAGE ${pageNumber} | ${handoutType}</div>
    </div>
    
    <div class="section-title">주요 핵심 요약</div>
    <div class="content-box">
      <div class="summary">${analysis.summary}</div>
    </div>

    <div class="section-title">핵심 질문 및 풀이</div>
    <div class="questions">
      ${analysis.questions.map((q, idx) => `
        <div class="q-card">
          <div class="q-text">
            <span style="color: #6366f1; opacity: 0.5;">${String(idx + 1).padStart(2, '0')}</span>
            ${q.question.replace(/^\s*\d+\s*[.)]\s*/, '').trim()}
          </div>
          <div class="a-text">${q.bestAnswer}</div>
          <div class="insight-text">
            <span class="badge">Insight</span>
            ${q.explanation}
          </div>
        </div>
      `).join('')}
    </div>

    ${analysis.backgroundKnowledge ? `
      <div class="section-title">배경지식 확장</div>
      <div class="content-box" style="background: #f1f5f9;">
        <div style="font-weight: 900; font-size: 11pt; margin-bottom: 2mm; color: #1e293b;">${analysis.backgroundKnowledge.title}</div>
        <div style="font-size: 10pt; color: #475569; text-align: justify;">${analysis.backgroundKnowledge.content}</div>
      </div>
    ` : ''}
  `;

  container.appendChild(inner);
  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    return canvas.toDataURL('image/jpeg', 0.95);
  } finally {
    document.body.removeChild(container);
  }
}

export async function exportFullPdf(
  analyses: Record<number, PageAnalysis>,
  pdf: pdfjs.PDFDocumentProxy | null,
  fileName: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // 표지 (한글 폰트 이슈를 피하기 위해 여기도 폰트 설정을 Arial 등으로 제한하거나 최소화)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text('DEEP READING LECTURE ARCHITECT', 20, 80);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(99, 102, 241);
  doc.text('PREMIUM EDUCATIONAL ASSETS', 20, 95);

  let processedCount = 0;
  const analysisEntries = Object.entries(analyses).sort((a, b) => Number(a[0]) - Number(b[0]));
  const totalToProcess = analysisEntries.length;

  for (const [pageNumStr, analysis] of analysisEntries) {
    const pageNum = Number(pageNumStr);

    // 1. 원본 PDF 페이지 (이미지) - 먼저 추가
    if (pdf) {
      try {
        const pdfImg = await getPageImageData(pdf, pageNum);
        if (pdfImg) {
          doc.addPage();
          doc.setFillColor(248, 250, 252);
          doc.rect(0, 0, pageWidth, pageHeight, 'F');

          // 이미지를 가운데 정렬하여 배치
          const imgRatio = 1 / 1.414; // A4 ratio
          const targetW = pageWidth * 0.9;
          const targetH = targetW / imgRatio;
          const x = (pageWidth - targetW) / 2;
          const y = (pageHeight - targetH) / 2;

          doc.addImage(pdfImg, 'JPEG', x, y, targetW, targetH);

          // 페이지 번호 표시
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`REFERENCE PAGE ${pageNum}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
        }
      } catch (err) {
        console.error(`Failed to capture PDF page ${pageNum}:`, err);
      }
    }

    // 2. 분석 내용 페이지 (html2canvas 사용) - 다음에 추가
    const analysisImg = await captureAnalysisContent(analysis, pageNum, 'student');
    doc.addPage();
    doc.addImage(analysisImg, 'JPEG', 0, 0, pageWidth, pageHeight);

    processedCount++;
    onProgress?.(Math.round((processedCount / totalToProcess) * 100));
  }

  doc.save(`강의안_${fileName.replace(/\.[^/.]+$/, '')}.pdf`);
}
