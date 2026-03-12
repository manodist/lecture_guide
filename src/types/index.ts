export interface WebResource {
  title: string;
  url: string;
  type: 'article' | 'video' | 'encyclopedia' | 'blog' | 'other';
  confidence?: number;
}

export type PageType = 'general' | 'poem' | 'short-answer' | 'nonfiction' | 'havruta' | 'topic-exploration' | 'planning' | 'cover' | 'lesson-plan' | 'summary';

export interface PageAnalysis {
  pageType: PageType;
  summary: string;
  explanationStrategy: {
    coreConcept: string;
    explanationSteps: string[];
  };
  keyPoints: {
    title: string;
    description: string;
    teacherTip: string;
  }[];
  questions: {
    question: string;
    bestAnswer: string;
    explanation: string;
  }[];
  instructorScript: string;
  lecturerGuide: {
    overview: string;
    steps: {
      phase: string;
      instruction: string;
    }[];
    openingScript: string;
  };
  backgroundKnowledge: {
    title: string;
    content: string;
  };
  studentWorksheet: {
    keyConcepts: string[];
  };
  keywords: string[];
  resources: WebResource[];
  recommendedResources?: {
    type: string;
    title: string;
  }[];
}

export interface ReferenceData {
  name: string;
  content: string;
}

export interface ReferencePair {
  id: string;
  name: string; // 레퍼런스 별칭 (예: "2024 수능특강 문학 분석 스타일")
  description?: string;
  sourceText: string; // 학습할 원문 텍스트
  analysis: PageAnalysis; // 학습할 이상적인 분석 결과
}
