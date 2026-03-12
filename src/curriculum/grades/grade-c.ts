import type { GradeDefinition } from '../types';

export const GRADE_C: GradeDefinition = {
    id: 'C',
    label: 'C단계 (중학생/세계 명작)',
    description: '중학생을 위한 비판적 사고와 문학적 상징 분석',
    basePrompt: `
3. **C단계 (중학생/기본 표준) 규칙 - [Default Standard]**:
   - **말투**: "작가의 의도를 비판적으로 분석하고 시대적 배경과 연결해 봅시다." (학술적이고 분석적인 어조)
   - **질문 스타일**: 문학적 상징, 사회적 배경과의 연결, 주제 의식 탐구, 작가의 가치관 비판 등 심화 분석 중심.
   - **어휘**: 추상적 개념어(형상화, 역설, 반어 등) 및 문학 비평 용어를 적극적으로 사용하라.
`,
    works: [
        { title: '어린 왕자', specificPrompt: '"길들임"과 "순수함", 그리고 어른들의 모순된 세계를 중심으로 질문을 구성하세요.' },
        { title: '노인과 바다' },
        { title: '레 미제라블' },
        { title: '키다리 아저씨' },
        { title: '안네의 일기' },
        { title: '동물 농장' },
        { title: '노트르담의 꼽추' },
        { title: '왕자와 거지' },
        { title: '타임 머신' },
        { title: '1984' },
        { title: '베니스의 상인' },
        { title: '걸리버 여행기' },
        { title: '수레바퀴 아래서' },
        { title: '페스트' },
        { title: '변신' },
        { title: '도리언 그레이의 초상', aliases: ['도리언 그레이'] },
        { title: '지구에서 달까지' },
        { title: '쿠오바디스' },
        { title: '주홍 글씨' },
        { title: '위대한 유산' },
        { title: '위대한 개츠비' },
        { title: '죄와 벌' },
        { title: '오만과 편견' },
        { title: '파우스트' },
        { title: '돈키호테' },
        { title: '카라마조프의 형제', aliases: ['카라마조프가의 형제들'] },
        { title: '대지' },
        { title: '도련님' },
        { title: '올리버 트위스트' },
        { title: '바람과 함께 사라지다' },
        { title: '아버지와 아들' },
        { title: '프랑켄슈타인' },
        { title: '적과 흑' },
        { title: '데미안', specificPrompt: '"새는 알을 깨고 나온다"는 성장과 자아 성찰의 주제를 깊이 있게 다루세요.' },
        { title: '젊은 베르테르의 슬픔', aliases: ['젊은 베르테르'] },
        { title: '멋진 신세계' },
        { title: '모비딕' },
        { title: '오페라의 유령' },
        { title: '두 도시 이야기' },
        { title: '우주 전쟁' },
        { title: '파리대왕' },
        { title: '신곡' },
        { title: '이방인' }
    ]
};
