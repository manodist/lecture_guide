---
template: design
version: 1.2
description: PDCA Design phase document for Textbook Analysis logic and prompts
variables:
  - feature: textbook-analysis
  - date: 2026-02-14
  - author: Jarvis
  - project: lecture_guide
  - version: 0.1.0
---

# textbook-analysis Design Document

> **Summary**: Designing a context-aware multimodal AI analysis system for Heungbu-jeon lecture guides.
>
> **Project**: lecture_guide
> **Version**: 0.1.0
> **Author**: Jarvis
> **Date**: 2026-02-14
> **Status**: In Progress (PDCA Design Phase)
> **Planning Doc**: [textbook-analysis.plan.md](../01-plan/features/textbook-analysis.plan.md)

---

## 1. Overview

### 1.1 Design Goals

- Ensure AI analysis is strictly bounded by the provided Heungbu-jeon reference guide.
- Map textbook page numbers to the corresponding "Chapter" in the guide.
- Achieve a high-fidelity "Teacher-like" tone in Korean.
- Provide structured JSON output for UI rendering.

### 1.2 Design Principles

- **Context-First**: Always inject the relevant chapter of the reference guide before the textbook content.
- **Multimodal Integration**: Use the page image to detect visual nuances (illustrations, layouts) that text OCR might miss.
- **Haburuta-Centric**: The primary output should be a thought-provoking "Haburuta" question.

---

## 2. Architecture

### 2.1 Component Diagram

```
┌─────────────────┐       ┌──────────────────────┐       ┌──────────────────┐
│  React UI       │       │  Analysis Hook       │       │  Gemini 1.5 API  │
│  (App.tsx)      │◀─────▶│  (analyzeContent)    │◀─────▶│  (Multimodal)    │
└─────────────────┘       └──────────────────────┘       └──────────────────┘
        │                            │                           ▲
        │                            ▼                           │
        │                 ┌──────────────────────┐               │
        └────────────────▶│  Reference Data      │───────────────┘
                          │  (heungbuReference)  │
                          └──────────────────────┘
```

### 2.2 Data Flow

```
Page Image/Text → Reference Chapter Selection → Prompt Construction → Gemini Call → JSON Parsing → State Update → UI Refresh
```

---

## 3. Data Model

### 3.1 Entity Definition

```typescript
// Analysis Result Structure
interface AnalysisResult {
  pageNumber: number;
  chapterTitle: string;
  summary: string;
  haburutaQuestions: string[];
  keyKeywords: string[];
  visualContext: string; // Analysis of the illustration/layout
  schemaKnowledge: string; // Background info from the guide
}

// Global Analysis State
interface AnalysisState {
  currentResult: AnalysisResult | null;
  isLoading: boolean;
  error: string | null;
  history: AnalysisResult[];
}
```

---

## 4. Prompt Specification

### 4.1 System Instruction

```markdown
당신은 대한민국 최고의 국어 교사이자 '하부르타' 교육 전문가입니다.
제공된 '강의안 레퍼런스 가이드'를 기반으로, 학생이 보고 있는 '교과서 페이지'를 분석하여
가장 깊이 있고 통찰력 있는 강의 스크립트와 질문을 생성해야 합니다.
```

### 4.2 Prompt Template

```markdown
[강의안 레퍼런스 가이드 - 핵심 지식 베이스]
{HEUNGBU_REFERENCE_TEXT}

[현재 분석할 교과서 페이지 데이터]
- 페이지 번호: {pageNumber}
- 텍스트 내용: {pageText}
- 이미지 데이터: (첨부됨)

[수행 과제]
1. 레퍼런스 가이드에서 현재 페이지와 가장 관련 있는 챕터를 찾으세요.
2. 해당 챕터의 '핵심 하부르타 질문'을 현재 페이지의 맥락에 맞게 변형하여 3개 생성하세요.
3. 교과서 삽화(이미지)가 있다면, 그 그림이 주는 상징적의미를 분석하세요.
4. 결과는 반드시 한국어로, 친절하고 권위 있는 교사 말투로 작성하세요.
5. 결과는 아래 JSON 형식을 엄격히 준수하세요.
```

---

## 5. UI/UX Design

### 5.1 Analysis Pane Layout

```
┌───────────────────────────────────────┐
│ [헤더] 제 {n}강: 흥부전 분석 (AI)     │
├───────────────────┬───────────────────┤
│                   │                   │
│   [교과서 뷰어]    │   [AI 분석 패널]   │
│   (이미지/텍스트)  │   - 하부르타 질문  │
│                   │   - 핵심 키워드    │
│                   │   - 배경지식(Schema)│
│                   │                   │
└───────────────────┴───────────────────┘
```

---

## 8. Test Plan

### 8.1 Test Cases (Key)

- [ ] **Happy Path**: Textbook page 10 matches Chapter 1 (흥부의 가난) and generates relevant questions.
- [ ] **Missing Context**: Page contains no text (only image). AI should analyze the illustration.
- [ ] **Out of Context**: Input is not Heungbu-jeon. AI should politely decline or find the closest thematic link.

---

## 9. Implementation Order

1. [ ] Update `heungbuReference.ts` to include specific page-to-chapter mapping hints.
2. [ ] Refine `analyzeContentWithAI` in `App.tsx` with the new Prompt Template.
3. [ ] Add `AnalysisResult` type safety.
4. [ ] Enhance the UI components (`HaburutaCard`) to display the enriched data.

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-02-14 | Initial Design for Textbook Analysis Logic | Jarvis |
