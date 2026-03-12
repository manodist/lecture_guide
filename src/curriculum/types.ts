
export interface LiteratureWork {
    title: string;
    // 유의어나 다른 이름 (예: "지킬 박사와 하이드" vs "지킬박사와 하이드")
    aliases?: string[];
    // 이 작품에만 적용할 맞춤형 분석 지침
    specificPrompt?: string;
    // 함께 보여줄 미디어/자료 링크 (유튜브, 이미지 등)
    resources?: {
        type: 'video' | 'image' | 'music' | 'link';
        title: string;
        url: string;
    }[];
}

export interface GradeDefinition {
    id: 'A' | 'B' | 'C' | 'D' | 'General';
    label: string;
    description: string;
    // 이 단계의 기본 분석 프롬프트
    basePrompt: string;
    // 이 단계에 속한 문학 작품 리스트
    works: LiteratureWork[];
}
