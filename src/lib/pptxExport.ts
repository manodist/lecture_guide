import PptxGenJS from 'pptxgenjs';
import type { PageAnalysis } from '../types';
import * as pdfjs from 'pdfjs-dist';

// Color Palette (Based on Tailwind Indigo/Slate/Rose)
const COLORS = {
  primary: '6366F1', // Indigo 500
  primaryLight: 'E0E7FF', // Indigo 100
  primaryDark: '4338CA', // Indigo 700
  accent: 'F43F5E', // Rose 500
  dark: '0F172A', // Slate 900
  textMain: '334155', // Slate 700
  textSub: '64748B', // Slate 500
  white: 'FFFFFF',
  gray: '94A3B8', // Slate 400
  lightGray: 'F1F5F9', // Slate 100
  success: '10B981', // Emerald 500
};

// Helper: Get Display Title
function getDisplayTitle(analysis: PageAnalysis): string {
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
    case 'summary': return '핵심 내용 요약 및 구조화';
    case 'poem': return '시 분석 및 감상';
    case 'havruta': return '하브루타 질문 중심 대화';
    case 'planning': return '글쓰기 계획 및 개요 작성';
    default:
      return analysis.summary.split('.')[0].slice(0, 40).trim() || '작품 핵심 탐구';
  }
}

// Helper: Get PDF Page Image
async function getPageImageData(
  pdf: pdfjs.PDFDocumentProxy,
  pageNumber: number
): Promise<{ data: string; width: number; height: number }> {
  try {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 2.0 }); // High quality
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas context not available');

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    return {
      data: canvas.toDataURL('image/png'),
      width: viewport.width,
      height: viewport.height
    };
  } catch (error) {
    console.error('Error rendering PDF page:', error);
    return { data: '', width: 0, height: 0 };
  }
}

export async function exportToPptx(
  analyses: Record<number, PageAnalysis>,
  totalPages: number,
  pdf: pdfjs.PDFDocumentProxy | null,
  fileName: string
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.author = 'Deep Reading Lecture Architect';
  pptx.title = `Deep Reading Education System - ${fileName}`;

  // 1. Cover Slide
  const coverSlide = pptx.addSlide();
  coverSlide.background = { color: COLORS.dark };

  // Main System Name
  coverSlide.addText('DEEP READING EDUCATION SYSTEM', {
    x: 0.5, y: 1.5, w: 9.0, fontSize: 32, fontFace: 'Arial', bold: true, color: COLORS.white, align: 'center'
  });
  // Author/Architect Name
  coverSlide.addText('BY DEEP READING LECTURE ARCHITECT', {
    x: 0.5, y: 2.1, w: 9.0, fontSize: 16, fontFace: 'Arial', color: COLORS.primary, align: 'center', charSpacing: 1
  });
  coverSlide.addText(fileName.replace(/\.[^/.]+$/, ''), {
    x: 0.5, y: 2.5, w: 9.0, fontSize: 24, color: COLORS.primary, bold: true, align: 'center'
  });
  coverSlide.addText(`총 ${totalPages}페이지 분석 가이드`, {
    x: 0.5, y: 3.2, w: 9.0, fontSize: 18, color: COLORS.gray, align: 'center'
  });

  // Iterate Pages
  for (let i = 1; i <= totalPages; i++) {
    const analysis = analyses[i];
    if (!analysis) continue;

    const pageTitle = getDisplayTitle(analysis);
    let originalImage = { data: '', width: 0, height: 0 };

    if (pdf) {
      originalImage = await getPageImageData(pdf, i);
    }

    // Layout Ratio Refinement (2 : 1)
    // 16:9 Slide is 10 inches wide.
    // Content (Left): x=0.3, w=6.2 (approx 65%)
    // Image (Right): x=6.7, w=3.1 (approx 35%)
    const CONTENT_W = 6.2;
    const IMAGE_START_X = 6.7;
    const IMAGE_W = 3.1;

    const addRightImage = (slide: PptxGenJS.Slide) => {
      if (originalImage.data) {
        // Calculate aspect ratio fit for the NEW narrower right panel
        const containerW = IMAGE_W - 0.2;
        const containerH = 5.2;
        const imgRatio = originalImage.width / originalImage.height;
        const containerRatio = containerW / containerH;

        let w = containerW;
        let h = containerW / imgRatio;

        if (imgRatio < containerRatio) {
          h = containerH;
          w = containerH * imgRatio;
        }

        // Center in narrower right panel
        const x = IMAGE_START_X + (IMAGE_W - w) / 2;
        const y = (5.625 - h) / 2;

        slide.addImage({
          data: originalImage.data,
          x: x, y: y, w: w, h: h,
          sizing: { type: 'contain', w: w, h: h }
        });
      } else {
        slide.addText('(원본 이미지)', {
          x: IMAGE_START_X, y: 2.5, w: IMAGE_W, fontSize: 12, color: COLORS.gray, align: 'center'
        });
      }
    };

    // ==========================================
    // SLIDE A: Student (Learning Asset)
    // ==========================================
    const slideS = pptx.addSlide();
    slideS.background = { color: COLORS.white };

    // Header (Compact & High)
    slideS.addText('STUDENT HANDOUT', {
      x: 0.3, y: 0.2, w: CONTENT_W, fontSize: 8, color: COLORS.primary, bold: true, charSpacing: 1
    });
    // Display Page Type (Korean) + Title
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

    slideS.addText(`${typeLabel}${pageTitle}`, {
      x: 0.3, y: 0.35, w: CONTENT_W, fontSize: 10, color: COLORS.dark, bold: true
    });
    slideS.addText(`Page ${i}`, {
      x: 5.5, y: 0.35, w: 1.0, fontSize: 10, color: COLORS.gray, align: 'right'
    });
    slideS.addShape(pptx.ShapeType.line, {
      x: 0.3, y: 0.50, w: CONTENT_W, h: 0, line: { color: COLORS.lightGray, width: 1 }
    });

    // Content: Questions & Answers (Starting higher)
    let curY = 0.65;
    slideS.addText('핵심 질문 및 탐구 활동', {
      x: 0.3, y: curY, w: 2.5, fontSize: 8.5, color: COLORS.primaryDark, bold: true, h: 0.2
    });
    curY += 0.2;

    analysis.questions.slice(0, 5).forEach((q, idx) => {
      if (curY > 4.4) return;

      // Question (Tighter line spacing)
      slideS.addText(`Q${idx + 1}. ${q.question}`, {
        x: 0.3, y: curY, w: CONTENT_W, h: 0.25, fontSize: 8, color: COLORS.textMain, bold: true, valign: 'top'
      });
      curY += 0.22;

      // Answer
      slideS.addText(`[답변] ${q.bestAnswer}`, {
        x: 0.3, y: curY, w: CONTENT_W, h: 0.22, fontSize: 7, color: COLORS.success, valign: 'top'
      });
      curY += 0.20;

      // Explanation
      if (q.explanation && curY < 4.4) {
        slideS.addText(`* 해설: ${q.explanation}`, {
          x: 0.3, y: curY, w: CONTENT_W, h: 0.18, fontSize: 6.5, color: COLORS.textSub, italic: true, valign: 'top'
        });
        curY += 0.18;
      }
      curY += 0.05; // Small buffer between groups
    });

    // Background Knowledge
    if (analysis.backgroundKnowledge?.content) {
      const bgY = 4.5;
      slideS.addShape(pptx.ShapeType.rect, {
        x: 0.25, y: bgY, w: CONTENT_W + 0.1, h: 1.0, fill: { color: 'F8FAFC' }
      });
      slideS.addText('배경 지식 스토리', {
        x: 0.4, y: bgY + 0.05, w: 2.0, fontSize: 7.5, color: COLORS.gray, bold: true, h: 0.2
      });
      slideS.addText(analysis.backgroundKnowledge.content, {
        x: 0.4, y: bgY + 0.25, w: CONTENT_W - 0.2, h: 0.7, fontSize: 7, color: COLORS.textSub, valign: 'top'
      });
    }

    addRightImage(slideS);


    // ==========================================
    // SLIDE B: Teacher (Teaching Guide)
    // ==========================================
    const slideT = pptx.addSlide();
    slideT.background = { color: COLORS.white };

    // Header (Compact & High)
    slideT.addText('TEACHER HANDOUT', {
      x: 0.3, y: 0.2, w: CONTENT_W, fontSize: 8, color: COLORS.accent, bold: true, charSpacing: 1
    });
    slideT.addText(`${typeLabel}${pageTitle}`, {
      x: 0.3, y: 0.35, w: CONTENT_W, fontSize: 10, color: COLORS.dark, bold: true
    });
    slideT.addText(`Page ${i}`, {
      x: 5.5, y: 0.35, w: 1.0, fontSize: 10, color: COLORS.gray, align: 'right'
    });
    slideT.addShape(pptx.ShapeType.line, {
      x: 0.3, y: 0.50, w: CONTENT_W, h: 0, line: { color: COLORS.primaryLight, width: 1 }
    });

    curY = 0.8;

    // 1. Overview
    slideT.addText('수업 개요', {
      x: 0.3, y: curY, w: 2.0, fontSize: 8.5, h: 0.25, color: COLORS.primary, bold: true
    });
    curY += 0.22;
    slideT.addText(analysis.lecturerGuide?.overview || analysis.summary, {
      x: 0.3, y: curY, w: CONTENT_W, h: 0.5, fontSize: 7.5, color: COLORS.textMain, valign: 'top'
    });
    curY += 0.55; // 간격 축소

    // 2. Key Concepts (Single Line Boxed)
    if (analysis.studentWorksheet?.keyConcepts || analysis.keywords) {
      const concepts = analysis.studentWorksheet?.keyConcepts || analysis.keywords.slice(0, 4);
      const conceptsText = `핵심 개념 Tag:   ${concepts.join('   |   ')}`;

      slideT.addText(conceptsText, {
        x: 0.3, y: curY, w: CONTENT_W, h: 0.35, fontSize: 7.5, color: COLORS.primaryDark, bold: true,
        fill: { color: COLORS.primaryLight }, align: 'center', valign: 'middle'
      });
      curY += 0.45;
    }

    // 3. Recommended Resources (2x2 Grid for space efficiency)
    if (analysis.recommendedResources && analysis.recommendedResources.length > 0) {
      slideT.addText('추천 연계 자료', {
        x: 0.3, y: curY, w: 2.0, fontSize: 8.5, h: 0.2, color: COLORS.primary, bold: true
      });
      curY += 0.25;

      const resources = analysis.recommendedResources.slice(0, 4);
      resources.forEach((res, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const colW = (CONTENT_W - 0.2) / 2;
        const resText = `• [${res.type}] ${res.title}`;

        slideT.addText(resText, {
          x: 0.4 + (col * colW),
          y: curY + (row * 0.22),
          w: colW - 0.1,
          h: 0.22,
          fontSize: 7,
          color: COLORS.textSub,
          valign: 'top'
        });
      });
      const rowCount = Math.ceil(resources.length / 2);
      curY += (rowCount * 0.22) + 0.15;
    }

    // 4. Teaching Steps 
    if (analysis.lecturerGuide?.steps) {
      slideT.addText('진행 가이드', {
        x: 0.3, y: curY, w: 2.0, fontSize: 8.5, h: 0.2, color: COLORS.primary, bold: true
      });
      curY += 0.25;
      analysis.lecturerGuide.steps.slice(0, 3).forEach((step) => {
        slideT.addText(`- ${step.phase}: ${step.instruction}`, {
          x: 0.4, y: curY, w: CONTENT_W - 0.2, h: 0.3, fontSize: 7, color: COLORS.textMain, valign: 'top'
        });
        curY += 0.32; // Each step spacing (increased)
      });
    }

    // 5. Instructor Script 
    const scriptBoxY = 4.5;
    const scriptBoxH = 1.0;
    slideT.addShape(pptx.ShapeType.rect, {
      x: 0.25, y: scriptBoxY, w: CONTENT_W + 0.1, h: scriptBoxH, fill: { color: COLORS.primaryDark }
    });
    slideT.addText('강의 스크립트 (Teacher Script)', {
      x: 0.4, y: scriptBoxY + 0.05, w: 3.0, fontSize: 7, h: 0.2, color: COLORS.primaryLight, bold: true
    });
    slideT.addText(
      `"${analysis.instructorScript || analysis.lecturerGuide?.openingScript || '자료를 바탕으로 강의를 진행해 주세요.'}"`,
      {
        x: 0.4, y: scriptBoxY + 0.25, w: CONTENT_W - 0.2, h: 0.7, fontSize: 7, color: COLORS.white, italic: true, valign: 'top'
      }
    );

    addRightImage(slideT);
  }

  await pptx.writeFile({ fileName: `강의안_${fileName.replace(/\.[^/.]+$/, '')}.pptx` });
}

