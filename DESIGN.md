# Deep Reading Education System Design Documentation (DESIGN.md)

## 🎨 Design Vision: "Premium Educational Magazine"
Deep Reading Education System adopts a sophisticated, magazine-like aesthetic combined with high-tech glassmorphism to provide a premium educational experience for both lecturers and students.

---

## 🏗️ Brand System (Design Tokens)

### 1. Brand Identity
*   **System Name**: **Deep Reading Education System**
*   **Core Concept**: **Deep Reading** (심층 독해 및 분석 최적화)

### 2. Color Palette
| Token | Hex/Value | Usage |
| :--- | :--- | :--- |
| **Primary** | `#6366f1` (Indigo 500) | Brand color, primary buttons, accents |
| **Background (Dark)** | `#020617` | Main application background |
| **Card/Panel** | `#0f172a` | Workspace and interface panels |
| **Text Main** | `#f8fafc` | High visibility text |
| **Text Muted** | `#64748b` | Subtitles, labels, secondary info |
| **Glass** | `rgba(15, 23, 42, 0.6)` | Translucent UI layers with 20px blur |

### 3. Typography
*   **Modern Sans (Interface)**: `Inter`, `-apple-system`, `sans-serif`
*   **Modern Display (Headings)**: `Outfit`, `sans-serif` (Utility: `.heading-modern`)
*   **Premium Serif (Magazine Style)**: `Playfair Display`, `serif` (Utility: `.heading-magazine`)

---

## 📱 Component Architecture

### 1. The Glassmorphism Layer (`.glass-panel`)
*   **Backdrop Blur**: 20px
*   **Border**: `1px solid rgba(255, 255, 255, 0.1)`
*   **Shadow**: Subtle glow combined with indigo depth.

### 2. Analysis Canvas & A4 Handout Engine
*   **Concept**: Virtual A4 paper that acts as the "Master Handout."
*   **Layout Strategy**: Shifted from Absolute positioning to **Flexbox-based Flow** for maximum print reliability across multiple pages.
*   **A4HandoutEngine**: 
    *   Dimensions: Exactly `210mm x 297mm`.
    *   Padding: Standard `15mm` margin for safe printing.
    *   Footer: Brand signature (`Deep Reading Education System`) and Page Index included.

---

## 🖨️ Printing & Presentation Engine (v2.0)
*   **Multi-Page Precision**: Logic optimized to prevent content overflow and ensure perfect page breaks.
*   **Print Engine Features**:
    *   **Specific Shell Hiding**: Automatically hides `.app-header`, `.app-footer`, and navigation elements during print using `@media print`.
    *   **DOM Isolation**: Only `.print-content` elements are rendered with high priority during the print process.
    *   **Color Adjust**: Forced `exact` color adjustment for high-quality SVG and background rendering.

---

## 🚀 Upcoming Roadmap
*   **Dynamic Stickers**: Interactive stickers for student worksheets.
*   **Custom Themes**: Support for diverse educational themes beyond "Indigo Premium."
*   **Direct LMS Integration**: Connecting Deep Reading analyzed handouts to student dashboards.
