# 🎨 BKit-Gemini Design System & UI Documentation

## 1. 개요 (Overview)
본 문서는 BKit-Gemini '프리미엄 강의안 생성기'의 디자인 원칙, UI 컴포넌트 구조 및 시각적 아이덴티티를 정의합니다. 사용자로 하여금 '전문 비서'와 'CBO의 전략'이 결합된 프리미엄 경험을 제공하는 것에 초점을 맞춥니다.

## 2. 핵심 디자인 원칙 (Core Principles)
- **High-Fidelity Branding**: 슬레이트(Slate)와 인디고(Indigo)를 메인 컬러로 사용하여 신뢰감 있고 현대적인 스타업 감성을 유지합니다.
- **Strategic Visualization**: AI 분석 데이터를 단순 나열하지 않고, '전략적 의도', '마케팅 포인트' 등 비즈니스 가치가 높은 정보를 시각적으로 강조합니다.
- **Interactive Feedback**: 사용자의 조작(파일 업로드, 분석 시작, 페이지 이동)에 따라 부드러운 애니메이션(Framer Motion)과 즉각적인 피드백을 제공합니다.

## 3. 컬러 시스템 (Color Palette)
- **Primary**: `Indigo-600` (#4f46e5) - 핵심 액션 및 브랜드 강조
- **Background**: `Deep-Blue-Black` (#010413) - 젠(Zen) 레이아웃 메인 배경
- **Surface**: `Slate-900/80` - 플로팅 컨트롤 유리 질감
- **Paper**: `White` (#ffffff) - 종이 질감의 캔버스 (A4 Aspect Ratio)
- **Accent**:
  - `Emerald-500` - 긍정, 성공, 재무 감사
  - `Amber-500` - 주의, 하부르타 질문
  - `Rose-500` - 에러, 중요 경고

## 4. 타이포그래피 (Typography)
- **폰트**: Inter, Roboto, Outfit (Google Fonts)
- **Heirarchy**:
  - **H1**: `text-4xl font-black text-slate-900` (제목)
  - **H2**: `text-2xl font-black text-slate-800` (섹션 제목)
  - **Body**: `text-base text-slate-600`
  - **Note**: `text-sm italic text-slate-500`

## 5. 주요 UI 구성 요소 (Major Components)

### 5.1 AnalysisCanvas (메인 분석 화면)
- **Paper Texture**: 실제 종이와 같은 그림자(`shadow-2xl`)와 테두리(`border-slate-200`)를 사용하여 '정식 보고서' 느낌을 부여합니다.
- **Premium Fields Section**:
  - **Strategic Intent**: 인디고 빛의 상단 띠와 금색 스트라이프 아이콘 사용.
  - **Havruta Question**: 질문 중심의 레이아웃, 인용구 스타일의 시각화.
  - **Financial Audit**: 녹색 톤의 카드 레이아웃, '절감액' 강조.

### 5.2 Zen Layout Interface
- **Split Pane System**: 캔버스(좌)와 원본 뷰어(우)가 균형을 이루는 이중 판넬 구조.
- **Layout Resizer**: 사용자가 판넬 경계선을 드래그하여 비율을 조절할 수 있습니다.
- **Floating Controls**:
  - **Floating Nav (Top)**: 페이지 네비게이션 및 학생/교사 관점(Perspective) 전환.
  - **Zoom Control (Bottom)**: 50% ~ 250% 범위의 줌 제어.

### 5.3 Zoom & Scaling System
- **A4 Aspect Ratio**: 모든 문서 뷰어는 엄격한 A4 비율(1:1.414)을 유지합니다.
- **Base Dimension**: 기본 너비 600px를 기준으로 배율이 적용됩니다.
- **Dynamic Scaling**: `zoomScale` 상태에 따라 문서의 너비와 높이가 실시간으로 계산되며, 최대 2480px(A4 300dpi 수준)까지 확장이 가능합니다.
- **Scroll Management**: 확대 시 뷰포트를 벗어나는 영역은 커스텀 스크롤바(`scroll-thin`)를 통해 탐색 가능합니다.

## 6. 애니메이션 가이드 (Animation)
- **Page Transition**: 페이지 전환 시 `y: 20`, `opacity: 0`에서 페이드인 슬라이드 적용.
- **Loading State**: `animate-pulse` 및 커스텀 스피너를 활용하여 AI 연산 중임을 직관적으로 표시.

---
*Last Updated: 2026-02-14*
