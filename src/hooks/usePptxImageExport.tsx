
import { useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import PptxGenJS from 'pptxgenjs';
import type { PageAnalysis } from '../types';
import A4HandoutEngine from '../components/handout/A4/A4HandoutEngine';

export const usePptxImageExport = () => {
    const exportToPptxImages = useCallback(async (
        analyses: Record<number, PageAnalysis>,
        totalPages: number,
        fileName: string
    ) => {
        // 1. PPTX 초기화 (A4 레이아웃 설정)
        const pptx = new PptxGenJS();
        pptx.defineLayout({ name: 'A4', width: 8.27, height: 11.69 });
        pptx.layout = 'A4';
        pptx.author = 'AI Lecture Architect';
        pptx.title = fileName;

        // 2. 렌더링을 위한 임시 컨테이너 생성 (화면 밖)
        const container = document.createElement('div');
        container.style.position = 'fixed';
        container.style.top = '-10000px';
        container.style.left = '-10000px';
        container.style.width = '210mm'; // A4 width
        container.style.height = '297mm'; // A4 height
        container.style.backgroundColor = 'white';
        // Tailwind 스타일 상속을 위해 document.body에 추가
        document.body.appendChild(container);

        try {
            // 페이지별 순회
            for (let i = 1; i <= totalPages; i++) {
                const analysis = analyses[i];
                if (!analysis) continue;

                // --- (1) 학생용 슬라이드 캡처 ---
                await new Promise<void>((resolve) => {
                    const root = createRoot(container);
                    root.render(
                        <div className="w-[210mm] h-[297mm] bg-white text-slate-900">
                            {/* 이미지 캡처 시 스타일 누락 방지를 위해 div 래퍼 추가 */}
                            <A4HandoutEngine
                                analysis={analysis}
                                pageNumber={i}
                                viewMode="student"
                            />
                        </div>
                    );

                    // 렌더링 안정화를 위한 짧은 지연
                    setTimeout(async () => {
                        try {
                            const canvas = await html2canvas(container, {
                                scale: 2, // 고해상도 (Retina 대응)
                                useCORS: true,
                                logging: false,
                                backgroundColor: '#FFFFFF',
                                windowWidth: 794, // 210mm @ 96dpi approx
                                windowHeight: 1123
                            });

                            const imgData = canvas.toDataURL('image/png');
                            const slide = pptx.addSlide();
                            slide.addImage({
                                data: imgData,
                                x: 0,
                                y: 0,
                                w: '100%',
                                h: '100%'
                            });

                            root.unmount();
                            resolve();
                        } catch (err) {
                            console.error(`Page ${i} (Student) capture failed:`, err);
                            root.unmount();
                            resolve();
                        }
                    }, 300); // 300ms rendering wait
                });


                // --- (2) 선생님용 슬라이드 캡처 ---
                await new Promise<void>((resolve) => {
                    const root = createRoot(container);
                    root.render(
                        <div className="w-[210mm] h-[297mm] bg-white text-slate-900">
                            <A4HandoutEngine
                                analysis={analysis}
                                pageNumber={i}
                                viewMode="teacher"
                            />
                        </div>
                    );

                    setTimeout(async () => {
                        try {
                            const canvas = await html2canvas(container, {
                                scale: 2,
                                useCORS: true,
                                logging: false,
                                backgroundColor: '#FFFFFF',
                                windowWidth: 794,
                                windowHeight: 1123
                            });

                            const imgData = canvas.toDataURL('image/png');
                            const slide = pptx.addSlide();
                            slide.addImage({
                                data: imgData,
                                x: 0,
                                y: 0,
                                w: '100%',
                                h: '100%'
                            });

                            // 선생님용 슬라이드 노트 추가
                            if (analysis.instructorScript || analysis.lecturerGuide?.openingScript) {
                                const notes = [
                                    '[스크립트]',
                                    analysis.instructorScript || '',
                                    '',
                                    '[오프닝]',
                                    analysis.lecturerGuide?.openingScript || ''
                                ].join('\n');
                                slide.addNotes(notes);
                            }

                            root.unmount();
                            resolve();
                        } catch (err) {
                            console.error(`Page ${i} (Teacher) capture failed:`, err);
                            root.unmount();
                            resolve();
                        }
                    }, 300);
                });
            }

            // 3. 파일 저장
            await pptx.writeFile({ fileName: `강의안_${fileName.replace(/\.[^/.]+$/, '')}_Print.pptx` });

        } catch (error) {
            console.error('PPTX Generation Error:', error);
            throw error;
        } finally {
            // 뒷정리
            document.body.removeChild(container);
        }
    }, []);

    return { exportToPptxImages };
};
