---
template: plan
version: 1.2
description: PDCA Plan phase for improving textbook analysis quality
variables:
  - feature: textbook-analysis
  - date: 2026-02-14
  - author: Jarvis
  - project: lecture_guide
  - version: 0.1.0
---

# textbook-analysis Planning Document

> **Summary**: Improve the AI analysis quality for the Heungbu-jeon textbook and lecture guide.
>
> **Project**: lecture_guide
> **Version**: 0.1.0
> **Author**: Jarvis
> **Date**: 2026-02-14
> **Status**: In Progress (PDCA Plan Phase)

---

## 1. Overview

### 1.1 Purpose

The current AI analysis of textbook content (multimodal analysis with Gemini 1.5 Flash) is not yielding satisfactory results for the user. The goal is to refine the analysis logic to be more page-specific, accurate, and deeply integrated with the provided lecture guide (Heungbu-jeon background knowledge, Haburuta questions).

### 1.2 Background

The user (Sil-jang-nim) is developing a premium lecture guide service. The AI must act as an expert educator, not just a summarizer. It needs to detect "Hidden Context" and "Educational Value" from the textbook images and text, then mapping them to the predefined Haburuta curriculum.

### 1.3 Related Documents

- Requirements: Extracted text from `B-01흥부전 강의안(수업 가이드).pdf`
- References: `heungbu_guide.txt`, `ref_text.txt`
- Current Implementation: `src/App.tsx` (analyzeContentWithAI function)

---

## 2. Scope

### 2.1 In Scope

- [X] Reviewing current Gemini prompt logic.
- [ ] Optimizing context engineering using `bkit` principles.
- [ ] Enhancing the Haburuta question generation based on page context.
- [ ] Implementing a PDCA-based verification loop for analysis quality.
- [ ] Improving the UI display for analysis results to feel more "premium".

### 2.2 Out of Scope

- Implementing the entire application from scratch.
- Real-time video analysis.

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-01 | Contextual Page-to-Guide Mapping: AI must correctly identify which guide section applies to the current page. | High | Pending |
| FR-02 | Haburuta Question Enrichment: Generate 3+ deep-thinking questions per analysis. | High | Pending |
| FR-03 | Visual Evidence Analysis: AI must use image data to verify text OCR and add visual descriptions. | Medium | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Accuracy | Analysis match rate with guide > 90% | PDCA Check (Gap Analysis) |
| Performance | Analysis response time < 10s | Network timing |
| UX | "Premium" visual feedback (animations, typography) | Style Review |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] Revised Prompt Engineering for Gemini 1.5 Flash/Pro.
- [ ] Successful "Check" phase in PDCA with > 90% satisfaction score.
- [ ] Integration of PDCA status in the developer dashboard.
- [ ] Stable deployment on local development server.

### 4.2 Quality Criteria

- [ ] Zero lint errors in analysis code.
- [ ] Build succeeds on Vite.
- [ ] Notion archive updated with full analysis results.

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Gemini Hallucination | High | Medium | Use strict context constraints in prompt ("Only use provided reference"). |
| Slow Response Time | Medium | Low | Use Gemini 1.5 Flash for speed, fallback to Pro for depth. |

---

## 6. Architecture Considerations

### 6.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure (`components/`, `lib/`, `types/`) | Static sites, portfolios, landing pages | ☐ |
| **Dynamic** | Feature-based modules, services layer | Web apps with backend, SaaS MVPs | ☑ |
| **Enterprise** | Strict layer separation, DI, microservices | High-traffic systems, complex architectures | ☐ |

### 6.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| AI Model | Gemini 1.5 Flash vs Pro | Gemini 1.5 Flash | Multimodal speed and cost-efficiency. |
| State Management | React Context | Context | Sufficient for the current app scope. |
| PDCA Framework | bkit Skill | bkit Skill | Automated phase progression and gap detection. |

---

## 7. Convention Prerequisites

### 7.1 Existing Project Conventions

- [X] `README.md` exists.
- [X] `.env` for API keys.
- [X] ESLint configuration.

### 7.2 Conventions to Define/Verify

| Category | Current State | To Define | Priority |
|----------|---------------|-----------|:--------:|
| **Naming** | Mixed | CamelCase for functions, PascalCase for components. | High |
| **Folder structure** | Flat-ish | Feature-based src/features/analysis | High |

---

## 8. Next Steps

1. [ ] Write design document (`textbook-analysis.design.md`).
2. [ ] Research `bkit`'s `gap-detector` implementation for analysis verification.
3. [ ] Apply improved prompts to `src/App.tsx`.

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-02-14 | Initial PDCA Plan for Textbook Analysis | Jarvis |
