# 🎓 Lecture Guide — AI 교재 분석 · 수업 가이드 & A4 학습지 생성기

> PDF 교재를 업로드하면 AI가 페이지·구간별로 분석해 **수업 가이드, 학생/교사 모드 해설, A4 인쇄용 학습지(핸드아웃), PPTX·PDF 자료**를 자동 생성하는 교육용 웹 스튜디오입니다.

---

## ✨ 주요 기능

### 1) PDF 교재 뷰어 & 분할 화면
- 드래그 앤 드롭으로 PDF 교재를 불러와 원문 뷰어와 AI 분석 패널을 나란히 배치합니다.
- 좌우 분할 비율(20~80%)을 마우스로 자유롭게 조절하고, 확대/축소 및 **발표(프레젠테이션) 모드** 전환을 지원합니다.

### 2) AI 다중 모델 실시간 분석
- Gemini 폴백 체인(`gemini-3.1-flash-lite-preview`, `gemini-3-flash`, `gemini-2.5-flash` 등)과 Groq, Vercel AI SDK를 연동해 안정적인 스트리밍 분석을 제공합니다.
- 단일 페이지 즉시 분석, 지정 페이지 범위 분석, 전체 교재를 아우르는 **마스터 분석**까지 지원합니다.

### 3) 학생/교사 뷰 전환 & 커리큘럼 레퍼런스
- 동일한 분석 결과를 **학생용 / 교사용** 관점으로 즉시 전환해 수업 준비와 현장 강의에 모두 활용할 수 있습니다.
- A~D 단계별 커리큘럼(`src/curriculum/grades/`)과 사용자 참고 자료(`ReferenceUpload`)를 결합한 맞춤형 해설을 제공합니다.

### 4) A4 학습지(핸드아웃) & 다중 내보내기
- `A4HandoutEngine`으로 깔끔하게 조판된 A4 인쇄용 학습지 뷰를 제공합니다.
- **전체 PDF 내보내기**(`jsPDF` + `html2canvas`) 및 **PPTX 슬라이드 내보내기**(`pptxgenjs`)를 원클릭으로 실행할 수 있습니다.

---

## 📁 프로젝트 구조

```text
lecture_guide/
├── api/
│   └── ai-proxy.ts                   # 서버리스 AI 프록시 및 모델 폴백 체인
├── index.html                        # HTML 엔트리
└── src/
    ├── App.tsx                       # 메인 스튜디오 (분할 뷰, 발표 모드, 내보내기 제어)
    ├── components/
    │   ├── pdf/                      # PdfViewer (PDF 렌더링 및 페이지 네비게이션)
    │   ├── analysis/                 # AnalysisCanvas, 범위 분석 모달
    │   ├── handout/A4/               # A4HandoutEngine 등 A4 인쇄용 학습지 컴포넌트
    │   └── reference/                # 참고 자료 업로드 및 매칭 패널
    ├── curriculum/                   # A~D 단계별 커리큘럼 정의 및 데이터
    ├── hooks/                        # usePdfLoader, useAiAnalysis, usePptxImageExport 등
    └── lib/                          # gemini.ts, pdfExport.ts, pptxExport.ts
```

---

## 🛠️ 기술 스택

| 구분 | 사용 기술 |
| :--- | :--- |
| **코어 / 언어** | React 19, TypeScript |
| **빌드 / 스타일** | Vite 7, Tailwind CSS v3, Framer Motion, Lucide React |
| **PDF 뷰어 / 파싱** | `@react-pdf-viewer/core`, `pdfjs-dist`, `pdf-parse` |
| **AI SDK / 모델** | `@google/generative-ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `groq-sdk`, `ai` |
| **문서 내보내기** | `jspdf`, `html2canvas`, `pptxgenjs` |

---

## 🚀 로컬 실행 방법

```bash
# 저장소 복제 및 패키지 설치
git clone https://github.com/manodist/lecture_guide.git
cd lecture_guide
npm install

# 로컬 개발 서버 실행
npm run dev

# 타입 검사 및 프로덕션 빌드
npm run build

# 코드 품질(ESLint) 검사
npm run lint
```

> API 프록시(`api/ai-proxy.ts`) 사용을 위해 `.env.local`에 Gemini / Groq API 키 등 필요한 환경변수를 설정해 주세요.
