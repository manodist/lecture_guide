import { GRADE_A } from './grades/grade-a';
import { GRADE_B } from './grades/grade-b';
import { GRADE_C } from './grades/grade-c';
import { GRADE_D } from './grades/grade-d';
import type { LiteratureWork, GradeDefinition } from './types';

// 모든 학년 데이터를 배열로 관리
const ALL_GRADES: GradeDefinition[] = [GRADE_A, GRADE_B, GRADE_C, GRADE_D];

export interface DetectedInfo {
    grade: 'A' | 'B' | 'C' | 'D' | 'General';
    work?: LiteratureWork;
    isSpecificWork: boolean;
}

/**
 * 텍스트에서 학년과 작품을 감지하는 핵심 함수
 */
export const detectCurriculumInfo = (text: string): DetectedInfo => {
    // 1. 작품 제목 매칭 (우선순위 높음)
    for (const gradeDef of ALL_GRADES) {
        for (const work of gradeDef.works) {
            if (text.includes(work.title)) {
                return { grade: gradeDef.id, work, isSpecificWork: true };
            }
            if (work.aliases) {
                for (const alias of work.aliases) {
                    if (text.includes(alias)) {
                        return { grade: gradeDef.id, work, isSpecificWork: true };
                    }
                }
            }
        }
    }

    // 2. 학년 키워드 패턴 매칭 (차순위)
    if (/(A-[0-9]+|A단계|초등 저학년)/i.test(text)) return { grade: 'A', isSpecificWork: false };
    if (/(B-[0-9]+|B단계|초등 고학년)/i.test(text)) return { grade: 'B', isSpecificWork: false };
    if (/(C-[0-9]+|C단계|중등|중학생)/i.test(text)) return { grade: 'C', isSpecificWork: false };
    if (/(D-[0-9]+|D단계|고등|고등학교|수능|모의고사)/i.test(text)) return { grade: 'D', isSpecificWork: false };

    // 3. 기본값
    return { grade: 'C', isSpecificWork: false };
};

/**
 * 감지된 정보를 바탕으로 최종 분석 프롬프트를 생성하는 함수
 */
export const getCurriculumPrompt = (info: DetectedInfo): string => {
    const gradeDef = ALL_GRADES.find(g => g.id === info.grade);
    const basePrompt = gradeDef ? gradeDef.basePrompt : GRADE_C.basePrompt;

    let finalPrompt = basePrompt;

    // 작품 전용 지침이 있다면 추가
    if (info.work && info.work.specificPrompt) {
        finalPrompt += `
[작품별 특별 분석 지침: ${info.work.title}]
${info.work.specificPrompt}
`;
    }

    // 작품에 연결된 리소스(이미지/영상)가 있다면 추천
    if (info.work && info.work.resources && info.work.resources.length > 0) {
        const resourcesText = info.work.resources.map(r => `- [${r.type}] ${r.title}: ${r.url}`).join('\n');
        finalPrompt += `
[추천 미디어 자료 참고]
이 작품과 관련된 아래 자료들을 분석 해설이나 추천 자료 섹션에 적극 반영하라:
${resourcesText}
`;
    }

    return finalPrompt;
};
