import type { GradeDefinition } from '../types';

export const GRADE_B: GradeDefinition = {
    id: 'B',
    label: 'B단계 (초등 4~6학년/고학년)',
    description: '초등 고학년을 위한 논리적 탐구와 인과관계 분석',
    basePrompt: `
2. **B단계 (초등 4~6학년/고학년) 규칙**:
   - **말투**: "이 부분은 작가가 어떤 의도로 썼을까요? 함께 생각해 봅시다." (논리적 탐구를 유도하는 정중한 어조)
   - **질문 스타일**: "왜 그렇게 생각했나요?", "이 사건의 원인은 무엇인가요?" 같은 인과관계와 근거를 묻는 질문 중심.
   - **어휘**: 교과서에 나오는 학습 어휘를 사용하고, 논리적인 문장 구성을 사용하라.
`,
    works: [
        { title: '흥부전' },
        { title: '심청전', specificPrompt: '이 이야기는 "효"라는 전통적 가치와 "희생"의 의미를 중심으로 질문을 구성하세요.' },
        { title: '서사무가' },
        { title: '옹고집전' },
        { title: '홍계월전', specificPrompt: '여성 영웅의 활약상과 사회적 역할 변화에 초점을 맞추세요.' },
        { title: '적성의전' },
        { title: '김원전' },
        { title: '장화홍련전' },
        { title: '삼국유사' },
        { title: '두껍전' },
        { title: '박씨전', specificPrompt: '병자호란이라는 역사적 배경과 여성 영웅의 능력을 연결하여 분석하세요.' },
        { title: '금방울전' },
        { title: '별주부전' },
        { title: '강림도령' },
        { title: '박문수전', aliases: ['박문수'] },
        { title: '홍길동전' },
        { title: '허생전' }
    ]
};
