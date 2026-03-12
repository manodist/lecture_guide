# 🚀 BKit-Gemini Technical Specification v1.5.1

## 1. Project Overview
**Project Name**: Deep Reading Lecture Guide
**Standard Agent Version**: bkit-gemini v1.5.1 (CTO Lead Mode)
**Objective**: AI-powered educational reference generation with multi-modal analysis and high-fidelity persistence.

## 2. Architecture Standard
### 2.1 UI/UX Layer (React + Vite)
- **Framework**: React 19 (Strict Mode)
- **Styling**: Tailwind CSS (Optimized for dark mode/glassmorphism)
- **Visual Effects**: Framer Motion for premium orchestrations
- **Icons**: Lucide React (Consolidated set)

### 2.2 Core Logic Layer (Hooks & Services)
- **PDF Engine**: `pdfjs-dist` (Client-side rendering & text extraction)
- **AI Orchesrator**: `gemini.ts` with local Ollama fallback for resilience.
- **Memory Management**: Persistent caching of analysis results per page.

### 2.3 Integration Layer (BKit Plugins)
- **Stitch MCP**: Used for rapid UI prototyping and variant generation.
- **Notion Master Service**: 100% Fidelity archiving of all technical and creative artifacts.

## 3. Development Principles
1. **CTO Leadership**: Every module must have architectural integrity and clear documentation.
2. **Zero Omission**: Notion archiving must maintain the "Master Source of Truth."
3. **Resilience**: API Failures must be handled gracefully through Fallback LLM (Ollama).
4. **Performance**: Heavy tasks (PDF analysis) must be non-blocking and show progress.

## 4. Current Roadmap
- [x] Multimodal analysis implementation
- [x] Ollama local fallback system
- [ ] Automated export for bookstore product pages (Pencil Tool integration)
- [ ] Real-time research grounding for educational schema

---
**Lead by**: CTO BKit-Gemini v1.5.1 🫡
