import { Layout, Monitor } from 'lucide-react';
import { motion } from 'framer-motion';

interface PdfViewerProps {
  file: File | null;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  currentPage: number;
  totalPages: number;
  zoomScale: number;
}

const PdfViewer: React.FC<PdfViewerProps> = ({ file, canvasRef, currentPage, totalPages, zoomScale }) => {
  return (
    <div className="flex flex-col flex-1 overflow-hidden relative group">
      <div className="pdf-container overflow-auto scroll-thin py-8 flex flex-col items-center">
        {!file ? (
          <div className="opacity-10 flex flex-col items-center flex-1 justify-center">
            <Layout size={120} strokeWidth={0.5} />
            <p className="mt-8 text-xs font-black tracking-[0.5em]">SYSTEM STANDBY</p>
          </div>
        ) : file.name.endsWith('.pptx') ? (
          <div
            className="paper-mockup p-12 text-center group justify-center shrink-0"
            style={{
              width: `calc(90% * ${zoomScale})`,
              aspectRatio: '1 / 1.4142',
              maxWidth: '2480px',
              maxHeight: '3508px'
            } as React.CSSProperties}
          >
            <div className="w-24 h-24 bg-rose-500/10 rounded-full flex items-center justify-center mb-6 mx-auto group-hover:scale-110 transition-transform">
              <Monitor size={48} className="text-rose-500" />
            </div>
            <h4 className="text-xl font-bold mb-2 text-slate-900">PPTX PREVIEW MODE</h4>
            <p className="text-slate-500 text-xs leading-relaxed max-w-xs mx-auto">
              PPTX 프리뷰 엔진을 준비 중입니다.
              <br />
              분석 정보는 정상적으로 출력됩니다.
            </p>
          </div>
        ) : (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="paper-mockup p-8 sm:p-12 transition-all origin-top shrink-0"
            style={{
              width: `calc(90% * ${zoomScale})`,
              aspectRatio: '1 / 1.4142',
              maxWidth: '2480px',
              maxHeight: '3508px'
            } as React.CSSProperties}
          >
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/paper-fibers.png')]" />
            <canvas ref={canvasRef} className="w-full h-auto shadow-inner relative z-10 block" />
            <div className="absolute bottom-6 right-6 bg-slate-900 text-white shadow-xl px-4 py-1.5 rounded-lg text-[10px] font-black italic border border-white/20 tracking-widest z-20">
              {currentPage} / {totalPages}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default PdfViewer;
