import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import type { PageAnalysis, ReferenceData, ReferencePair } from '../types';
import { detectCurriculumInfo, getCurriculumPrompt } from '../curriculum';

/**
 * [기능: Gemini AI 설정 및 모델 체인]
 * AI가 답변을 할 때 사용할 모델들의 목록과 보안 설정(Safety Settings)을 정의합니다.
 * 상황에 따라 모델을 번갈아 가며 사용해서 안정성을 높입니다.
 */
const DEFAULT_MODEL = 'gemini-2.5-flash';

// AI 모델들이 줄지어 대기 중이에요. 하나가 안 되면 다음 모델이 출동합니다!
const MODEL_FALLBACK_CHAIN = [
  "gemini-3.1-flash-lite-preview",  // 500 RPD (가장 넉넉)
  "gemini-3.1-flash-lite",          // 500 RPD (가장 넉넉)
  "gemini-3-flash",          // 20 RPD
  "gemini-2.5-flash",                // 20 RPD
  'gemini-2.5-flash-lite',

];

// AI가 위험하거나 부적절한 답변을 하지 않도록 안전 등급을 설정합니다.
const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

/**
 * [기능: API 키 마스터 열쇠 꾸러미]
 * 환경 변수(.env)에 저장된 여러 개의 Gemini API 키를 가져옵니다.
 * 키가 여러 개면 하나가 한도 초과(429 Error)되어도 다른 키로 계속 일할 수 있어요!
 */
const getGeminiKeyChain = (): string[] => {
  const env = import.meta.env;

  // 어떤 키가 있는지, 길이는 얼마나 되는지 로그로 확인해 봅니다. (보안상 실제 키는 안 보여줘요!)
  const v1 = env.VITE_GEMINI_API_KEY;
  const v2 = env.VITE_GEMINI_API_KEY_SECONDARY;
  const v3 = env.VITE_GEMINI_API_KEY_TERTIARY;

  console.log('[Gemini] Key Check:', {
    VITE_GEMINI_API_KEY: v1 ? `Present (len: ${v1.length})` : 'Missing',
    VITE_GEMINI_API_KEY_SECONDARY: v2 ? `Present (len: ${v2.length})` : 'Missing',
    VITE_GEMINI_API_KEY_TERTIARY: v3 ? `Present (len: ${v3.length})` : 'Missing',
    MODE: env.MODE,
    DEV: env.DEV
  });

  const keys = [v1, v2, v3]
    .map((k) => (typeof k === 'string' ? k.trim() : ''))
    .filter((k) => k.length > 0);

  if (keys.length === 0) {
    console.error('[Gemini] CRITICAL: No API keys found in import.meta.env!');
    console.log('[Gemini] All VITE_ keys:', Object.keys(env).filter(k => k.startsWith('VITE_')));
  }

  return Array.from(new Set(keys));
};

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}
type AnalysisTraceCallback = (message: string) => void;

interface ParsedAnalysis {
  pageType?: string;
  summary?: string;
  explanationStrategy?: {
    coreConcept?: string;
    explanationSteps?: string[];
  };
  keyPoints?: { title?: string; description?: string; teacherTip?: string }[];
  questions?: ({ question?: string; bestAnswer?: string; explanation?: string } | string)[];
  instructorScript?: string;
  lecturerGuide?: {
    overview?: string;
    steps?: { phase?: string; instruction?: string }[];
    openingScript?: string;
  };
  backgroundKnowledge?: {
    title?: string;
    content?: string;
  };
  studentWorksheet?: {
    keyConcepts?: string[];
  };
  keywords?: string[];
  recommendedResources?: { type?: string; title?: string }[];
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));




/**
 * [기능: 페이지 유형 감지 시스템]
 * 교재 페이지에 담긴 텍스트를 읽고, 이 페이지가 '수업 계획'인지, '글쓰기'인지, '시 해석'인지 알아맞힙니다.
 * 특정 단어(Hint)가 포함되어 있는지 정규표현식으로 꼼꼼히 검사해요!
 */

// 수업 계획(Lesson Plan) 페이지인지 확인해요.
const isLessonPlanHint = (text: string): boolean =>
  /(수업\s*계획|수업\s*구조|학습\s*목표|단원\s*개관|차시\s*별|Lesson\s*Plan|학습\s*내용|수업\s*흐름|설계도|로드맵|개념도|단원\s*구조)/i.test(text) ||
  (/(비문학|문학|쓰기)/i.test(text) && /(흐름|구조|맵|정리|관계|연결|영역)/i.test(text)) ||
  // 여러 문학 영역/장르 키워드가 나열된 개념 구조 페이지 (비문학+문학+쓰기 등)
  ([/비문학/i, /문학/i, /쓰기/i].filter(r => r.test(text)).length >= 2);

// 글쓰기 소재(Topic) 찾기 페이지인지 확인해요.
const isTopicExplorationHint = (text: string): boolean => {
  if (/^글감/i.test(text.trim().slice(0, 50))) return true;
  return /(글감|소재|이야기\s*주머니|작문\s*주제|생각\s*꺼리)/i.test(text) &&
    /(찾기|떠올리기|생각|경험|발상)/i.test(text);
};

// 주관식 문제 페이지인지 확인해요.
const isShortAnswerQuestionHint = (text: string): boolean =>
  /(지문|주관식|문제|읽고|답하기|독해|풀이|서술형)/i.test(text) &&
  /(풀기|작성|답변|정답|근거)/i.test(text);

// 비문학 지문 페이지인지 확인해요.
// 특징: 글자수 표시, 주제 키워드 없이 본문만 존재, 사진/그림 포함 가능, 다음 페이지에 주관식 문제 연결
const isNonfictionPassageHint = (text: string): boolean =>
  /(약\s*)?\d{2,4}\s*자\b/.test(text);

// 요약 및 구조화 페이지인지 확인해요.
const isSummaryStructureHint = (text: string): boolean =>
  /(요약|구조화|핵심어|소주제|keyword|summary|structure)/i.test(text);

// 시(Poem) 해석 페이지인지 확인해요.
const isPoemAnalysisHint = (text: string): boolean =>
  /(시조|시인|시어|화자|운문|산문시|운율)/i.test(text) ||
  (/(시|은유|상징|노래|가사|뮤지컬|넘버|작사|작곡)/i.test(text) &&
    /(해석|감상|의미|입장|분석|표현|정서|비유|심상|어조|수사|연|행)/i.test(text));

// 대화 토론(Havruta) 페이지인지 확인해요.
// 교재에는 "하브루타"라는 라벨이 없으므로, 산문 이야기 텍스트의 특징으로 감지합니다.
const isHavrutaExcerptHint = (text: string): boolean => {
  // 1) 명시적 하브루타 키워드 → 무조건 하브루타
  if (/(하브루타|하부르타)/i.test(text)) return true;

  // ★ 개념도/마인드맵/구조도 페이지 제외 (짧은 키워드 조각으로 구성된 다이어그램)
  if (/(개념도|마인드맵|단원\s*구조|학습\s*목표|단원\s*안내|학습\s*활동\s*안내)/i.test(text)) return false;
  // ★ 글자수 표시가 있는 비문학 지문 페이지 제외 (주관식 문제용 지문)
  if (/(약\s*)?\d{2,4}\s*자\b/.test(text)) return false;

  // ★ 실제 산문이 있는지 확인: 20자 이상의 문장이 2개 이상 있어야 산문 페이지로 간주
  //    개념도/다이어그램은 짧은 단어·구문 조각이라 이 조건을 통과하지 못함
  const sentences = text.match(/[가-힣a-zA-Z][^.!?。\n]*[.!?。]/g)?.filter(s => s.length >= 20) || [];
  if (sentences.length < 2) return false;

  // 2) 메타 키워드 조합 (발췌, 토론 등 지시문이 있는 경우)
  if (/(발췌|토론|짝\s*활동|모둠)/i.test(text) &&
    /(삶|사회|주제|관점|인물|사건|나누|생각|느낌|경험)/i.test(text)) return true;
  // 3) 산문 이야기 텍스트 특징: 서술·대사가 포함된 여러 문단의 이야기체
  //    (시 형태가 아니고, 번호 매긴 문제가 아닌 서사 텍스트)
  const hasNarrative = /(말했|물었|대답했|소리쳤|외쳤|속삭였|생각했|바라보|쳐다보|돌아보|눈물|한숨|웃으며|울며)/i.test(text);
  const hasDialogue = /"[^"]{2,}"/.test(text) || /「[^」]{2,}」/.test(text) || /'[^']{2,}'/.test(text);
  const hasStoryElements = /(아저씨|아이|소년|소녀|주인공|할머니|할아버지|어머니|아버지|선생님|친구)/i.test(text);
  const isNotPoem = !/(시조|시인|시어|화자|운문|운율)/i.test(text);
  const isNotQuestion = !/^\s*\d+[.)]\s/m.test(text);
  // 서사 특징이 2개 이상이고 시/문제가 아니면 하브루타로 추정
  const narrativeScore = [hasNarrative, hasDialogue, hasStoryElements].filter(Boolean).length;
  if (narrativeScore >= 2 && isNotPoem && isNotQuestion) return true;
  return false;
};

// 글쓰기 계획(Planning) 페이지인지 확인해요.
const isWritingPlanningHint = (text: string): boolean =>
  /(글쓰기|글감|마인드맵|브레인스토밍|개요|아웃라인|초안|기획|쓰기 훈련|글감모으기)/i.test(text) &&
  /(쓰기|작성|계획|구성|구조|아이디어|주제)/i.test(text);

const toSingleLine = (text: unknown): string => {
  if (typeof text !== 'string') return '';
  return text.replace(/\s+/g, ' ').trim();
};


const clampWords = (text: unknown): string => {
  return toSingleLine(text);
};





const dedupeByNormalized = <T>(items: T[], projector: (item: T) => unknown): T[] => {

  const seen = new Set<string>();
  return items.filter((item) => {
    const key = toSingleLine(projector(item)).toLowerCase();
    if (!key) return false;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};


const buildHavrutaQuestions = (
  base: { question: string; bestAnswer: string; explanation: string }[],
  keyPoints: { title?: string; description?: string }[],
  summary: string
) => {
  const coreTheme = toSingleLine(keyPoints?.[0]?.title || summary) || '이 이야기';

  const themeLabel = coreTheme ? `'${coreTheme}'` : '이 이야기의 주제';

  const havrutaDefaults = [
    {
      question: `[예시] 너도 비슷한 경험이나 느낌을 받은 적이 있니?`,
      bestAnswer: `[예시] 저도 비슷한 일이 있었어요. 그때 저는 좀 당황스러웠는데, 이 이야기 속 인물도 그랬을 것 같아요.`,
      explanation: `[예시] 그 경험이 지금의 너에게 어떤 영향을 주었는지 한 번 더 생각해 보면 좋겠어.`,
    },
    {
      question: `[예시] ${themeLabel} 관련해서, 인물이 이렇게 행동한 이유는 뭘까?`,
      bestAnswer: `[예시] 아마 그 인물은 자기가 소중하게 생각하는 것을 지키고 싶었던 것 같아요. 저라면 다르게 했을 수도 있지만, 그 마음은 이해가 돼요.`,
      explanation: `[예시] 좋은 생각이야. 그렇다면 "소중한 것을 지킨다"는 게 항상 좋은 결과로 이어질까? 한 발 더 생각해 보자.`,
    },
    {
      question: `[예시] 이 이야기가 말하려는 것이 우리가 살아가는 세상에서도 볼 수 있을까?`,
      bestAnswer: `[예시] 뉴스에서 본 적이 있는데, 비슷한 상황에서 사람들이 서로 다른 선택을 하는 걸 봤어요. 이 이야기랑 연결되는 것 같아요.`,
      explanation: `[예시] 잘 연결했어. 이야기 속 이야기가 우리 현실과 이어진다는 걸 느끼면, 책이 훨씬 가까워지지?`,
    },
    {
      question: `[예시] 만약 이 이야기의 인물이 정반대의 선택을 했다면 어떻게 되었을까?`,
      bestAnswer: `[예시] 반대로 했으면 결과가 완전히 달라졌을 것 같아요. 다른 인물 입장에서 보면 오히려 그게 더 나았을 수도 있었을 것 같아요.`,
      explanation: `[예시] 좋아, 한 가지 상황을 여러 눈으로 바라볼 수 있다는 게 하브루타의 힘이야. 어떤 관점이 더 설득력 있는지 친구와 비교해 보자.`,
    },
  ];

  // AI 질문이 존재하면 그대로 신뢰 (하브루타 프롬프트 규칙이 항상 주입되므로)
  return havrutaDefaults.map((d, i) => {
    const aiQ = base[i];
    const useAi = aiQ && toSingleLine(aiQ.question).length > 10;
    return {
      question: useAi ? toSingleLine(aiQ.question) : d.question,
      bestAnswer: useAi ? toSingleLine(aiQ.bestAnswer) : d.bestAnswer,
      explanation: useAi ? toSingleLine(aiQ.explanation) : d.explanation,
    };
  });
};

const buildWritingPlanningQuestions = (
  base: { question: string; bestAnswer: string; explanation: string }[],
  topicHint: string
) => {
  const seed = toSingleLine(topicHint) || '나의 이야기';
  const defaults = [
    {
      question: '생각 그물(마인드맵) 만들기: 나의 경험에서 출발해 어떤 재미있는 이야기들을 떠올릴 수 있나요?',
      bestAnswer: `중심 주제는 "${seed}"로 정하고, 내가 겪은 일, 그때 느낀 감정, 변했던 생각들을 가지를 뻗어 표현해 봅니다.`,
      explanation: '글을 쓰기 전에 내 마음속 보물상자(경험)를 열어 재료를 모으는 단계입니다.',
    },
    {
      question: '친구와 세상에게 전하는 메시지: 이 글을 통해 내가 친구들에게 꼭 해주고 싶은 한 마디는 무엇인가요?',
      bestAnswer: '나의 이야기를 시작으로, 우리 친구들과 우리 사회가 함께 고민해볼 수 있는 소중한 질문을 하나로 정리해 봅니다.',
      explanation: '나만 아는 이야기가 아니라, 다른 사람과 함께 나눌 수 있는 의미를 찾는 과정입니다.',
    },
    {
      question: '글의 뼈대 세우기: 이야기의 시작부터 끝까지, 어떤 순서로 글을 배치하면 좋을까요?',
      bestAnswer: '이야기 열기(도입) - 생각 펼치기(전개) - 다르게 보기(전환) - 마음 모으기(결말)의 순서로 계획을 세워요.',
      explanation: '건물을 짓기 전 설계도를 그리듯, 글의 전체 모습을 미리 그려보는 단계입니다.',
    },
    {
      question: '첫 문장 시작하기: 글의 첫 부분을 멋지게 시작하기 위한 나만의 작전은 무엇인가요?',
      bestAnswer: '가장 기억에 남는 장면으로 시작하거나, 독자의 궁금증을 자극하는 질문으로 첫 문단을 5문장 정도로 미리 써봅니다.',
      explanation: '생각만 하던 것을 실제로 종이 위에 옮겨보는 가장 중요한 시작 단계입니다.',
    },
  ];

  return defaults.map((d, i) => ({
    question: toSingleLine(base[i]?.question) || d.question,
    bestAnswer: toSingleLine(base[i]?.bestAnswer) || d.bestAnswer,
    explanation: toSingleLine(base[i]?.explanation) || d.explanation,
  }));
};

const buildPoemAnalysisQuestions = (
  base: { question: string; bestAnswer: string; explanation: string }[]
) => {
  const defaults = [
    {
      question: '제목의 비밀 찾기: 제목을 보고 시에 담긴 중심 생각을 한 문장으로 나타내 볼까요?',
      bestAnswer: '제목에 들어있는 단어와 시의 내용을 연결해서, 시인이 우리에게 말하고 싶은 가장 중요한 생각을 찾아봅니다.',
      explanation: '시의 얼굴인 제목을 통해 전체 내용을 짐작해 보는 활동입니다.',
    },
    {
      question: '시의 주인공(화자)과 대화하기: 지금 시 속에서 말하는 사람은 어떤 상황에 있고, 어떤 마음(정서)을 느끼고 있나요?',
      bestAnswer: '시 속에서 말하는 이가 처한 상황을 상상해 보고, 기쁨이나 슬픔, 그리움 같은 마음을 구체적인 단어로 찾아 적습니다.',
      explanation: '시의 목소리를 빌려 화자의 입장과 감정을 이해하는 과정입니다.',
    },
    {
      question: '마음으로 그리는 그림(심상): 시인이 사용한 특별한 단어나 비유적인 표현은 어떤 느낌이나 장면을 떠올리게 하나요?',
      bestAnswer: '시 속에 나오는 비유(마치 ~같은)나 감각적인 단어들이 머릿속에서 어떤 그림을 그려내는지 설명해 봅니다.',
      explanation: '시어의 비유적 의미를 깨닫고 시의 분위기를 생생하게 느끼는 활동입니다.',
    },
    {
      question: '나만의 울림: 시의 구절 중 나의 경험이나 생각과 가장 비슷하다고 느낀 부분은 어디이며, 그 이유는 무엇인가요?',
      bestAnswer: '내 마음을 두드린 구절을 하나 고르고, 내 생활 속에서 겪었던 비슷한 일이나 그때의 감정을 2~3문장으로 자유롭게 적어봅니다.',
      explanation: '시를 그냥 읽는 것에 그치지 않고 내 삶의 이야기로 가져오는 활동입니다.',
    },
  ];

  return defaults.map((d, i) => ({
    question: toSingleLine(base[i]?.question) || d.question,
    bestAnswer: toSingleLine(base[i]?.bestAnswer) || d.bestAnswer,
    explanation: toSingleLine(base[i]?.explanation) || d.explanation,
  }));
};

const buildShortAnswerQuestions = (
  base: { question: string; bestAnswer: string; explanation: string }[]
) => {
  return base.map((q) => ({
    question: toSingleLine(q.question),
    bestAnswer: toSingleLine(q.bestAnswer),
    explanation: toSingleLine(q.explanation) || '지문을 구조적으로 분석하며 핵심 키워드와 핵심 문장을 찾아 기억하는 방법 설명.',
  }));
};

const buildTopicExplorationQuestions = (
  base: { question: string; bestAnswer: string; explanation: string }[],
  summary: string
) => {
  const seed = toSingleLine(summary) || '이 글감';
  const defaults = [
    {
      question: '경험 떠올리기: 이 글감과 관련된 나만의 특별한 기억이나 경험은 무엇인가요?',
      bestAnswer: `"${seed}"을(를) 주제로 했을 때 가장 먼저 떠오르는 장면이나 사건을 3가지 정도 마인드맵으로 그려봅니다.`,
      explanation: '자신의 경험과 연결하여 글감을 구체화하는 첫 단계입니다.',
    },
    {
      question: '관점 넓히기: 이 소재를 다른 사람의 입장이나 세상의 이야기로 연결하면 어떤 생각이 드나요?',
      bestAnswer: '친구, 가족, 이웃의 입장에서 이 소재를 바라보거나, 최근 뉴스나 사회 문제와 연결해 봅니다.',
      explanation: '글감을 개인적 차원에서 사회적/보편적 차원으로 확장하는 질문입니다.',
    },
    {
      question: '상상력 펼치기: 만약 이 글감과 관련된 상황이 반대로 일어나거나, 전혀 다른 결과가 생긴다면 어떨까요?',
      bestAnswer: '현실의 제약을 벗어나 자유롭게 상상하며 창의적인 이야기의 씨앗을 찾아봅니다.',
      explanation: '고정관념을 깨고 새로운 발상을 유도하는 확장 질문입니다.',
    },
    {
      question: '표현 찾기: 내 생각을 가장 잘 나타낼 수 있는 참신한 단어나 비유적인 표현은 무엇일까요?',
      bestAnswer: '설명하기 어려운 느낌을 색깔, 날씨, 사물 등에 빗대어 표현해 봅니다.',
      explanation: '글의 맛을 살리는 창의적인 표현을 발굴하는 활동입니다.',
    },
    {
      question: '깊게 생각하기: 이 주제가 우리 삶에서 왜 중요할까요? 친구들에게 어떤 메시지를 전할 수 있을까요?',
      bestAnswer: '단순한 재미를 넘어, 이 글감을 통해 전달하고 싶은 가치나 교훈을 한 문장으로 정리해 봅니다.',
      explanation: '글쓰기의 목적과 독자에게 전할 메시지를 구체화하는 단계입니다.',
    },
  ];

  return defaults.map((d, i) => ({
    question: toSingleLine(base[i]?.question) || d.question,
    bestAnswer: toSingleLine(base[i]?.bestAnswer) || d.bestAnswer,
    explanation: toSingleLine(base[i]?.explanation) || d.explanation,
  }));
};

export const compactWritingPlanningOutput = (analysis: PageAnalysis): PageAnalysis => {
  const compactedQuestions = dedupeByNormalized(analysis.questions, (q) => q.question)
    .slice(0, 4)
    .map((q) => ({
      question: clampWords(q.question),
      bestAnswer: clampWords(q.bestAnswer),
      explanation: clampWords(q.explanation),
    }));

  const compactedKeyPoints = dedupeByNormalized(analysis.keyPoints, (k) => `${k.title} ${k.description}`)
    .slice(0, 2)
    .map((k) => ({
      title: clampWords(k.title),
      description: clampWords(k.description),
      teacherTip: clampWords(k.teacherTip),
    }));

  const compactedSteps = dedupeByNormalized(analysis.lecturerGuide.steps, (s) => `${s.phase} ${s.instruction}`)
    .slice(0, 3)
    .map((s) => ({
      phase: clampWords(s.phase),
      instruction: clampWords(s.instruction),
    }));

  return {
    ...analysis,
    summary: clampWords(analysis.summary),
    keyPoints: compactedKeyPoints,
    questions: compactedQuestions,
    instructorScript: clampWords(analysis.instructorScript),
    lecturerGuide: {
      ...analysis.lecturerGuide,
      overview: clampWords(analysis.lecturerGuide.overview),
      openingScript: clampWords(analysis.lecturerGuide.openingScript),
      steps: compactedSteps,
    },
    backgroundKnowledge: {
      ...analysis.backgroundKnowledge,
      title: clampWords(analysis.backgroundKnowledge.title || '배경지식'),
      content: clampWords(analysis.backgroundKnowledge.content || ''),
    },
  };
};

function extractJsonObjectFromResponse(responseText: string): unknown {
  const cleaned = responseText.trim();

  const fenced = cleaned.match(/```json\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    return JSON.parse(fenced[1]);
  }

  if ((cleaned.startsWith('{') && cleaned.endsWith('}')) || (cleaned.startsWith('[') && cleaned.endsWith(']'))) {
    return JSON.parse(cleaned);
  }

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }

  throw new Error('AI 응답에서 JSON 객체를 찾지 못했습니다.');
}



/**
 * [기능: AI 답변 생성 및 실패 대비 시스템]
 * AI에게 질문을 던지고 답변을 받아오는 핵심 함수입니다.
 * 1. 우선 로컬 환경의 API 키들을 사용해 직접 연결을 시도합니다.
 * 2. 만약 API 키가 없으면 클라우드 프록시(Proxy) 서버를 경유해 답변을 시도합니다.
 * 3. 한 모델이 실패하면 다음 모델(Fallback)로 넘어가며 끈질기게 답변을 받아냅니다!
 */
async function generateWithFallback(
  parts: (string | GeminiPart)[],
  onStream?: (chunk: string) => void,
  onTrace?: AnalysisTraceCallback
): Promise<{ text: string; model: string }> {
  const keyChain = getGeminiKeyChain();

  // [단계 1: 프록시 서버 사용] API 키가 하나도 없을 때 출동!
  if (keyChain.length === 0) {
    onTrace?.('[Gemini] No client-side API keys found. Attempting proxy fallback...');
    try {
      const response = await fetch('/api/ai-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', parts })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Proxy error: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('ReadableStream not supported');

      const decoder = new TextDecoder();
      let fullText = '';
      let usedModel = 'unknown-via-proxy';

      // 답변을 한 조각씩(Chunk) 받아서 실시간으로 합칩니다.
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (!line.trim()) continue;
          if (line.startsWith('0:')) {
            const text = JSON.parse(line.slice(2));
            fullText += text;
            if (onStream) onStream(text);
          } else if (line.startsWith('e:')) {
            const errorMsg = JSON.parse(line.slice(2));
            throw new Error(errorMsg);
          }
        }
      }

      const modelHeader = response.headers.get('x-vercel-ai-model');
      if (modelHeader) usedModel = modelHeader;

      return { text: fullText, model: usedModel };
    } catch (proxyError) {
      const msg = proxyError instanceof Error ? proxyError.message : String(proxyError);
      onTrace?.(`[Gemini] Proxy fallback failed: ${msg}`);
      throw new Error(`Cloud Analysis Failed: ${msg}`);
    }
  }

  // [단계 2: 직접 연결 시도] API 키가 있을 때 출동!
  const formattedParts = parts.map((p) => {
    if (typeof p === 'string') return { text: p };
    if ('text' in p && p.text) return { text: p.text };
    if ('inlineData' in p && p.inlineData) return { inlineData: p.inlineData };
    return { text: '' };
  });

  const attemptErrors: string[] = [];

  // 가지고 있는 키들을 하나씩 돌려가며 시도합니다.
  for (const key of keyChain) {
    const genAI = new GoogleGenerativeAI(key);

    // 각 키마다 여러 모델들을 순서대로 소환해 봅니다.
    for (const modelName of MODEL_FALLBACK_CHAIN) {
      try {
        onTrace?.(`[Gemini] direct call: model=${modelName}`);

        const model = genAI.getGenerativeModel({
          model: modelName,
          safetySettings: SAFETY_SETTINGS,
        });

        const result = await model.generateContentStream(formattedParts);

        let fullText = '';
        let firstTokenReceived = false;
        const waitStartMs = Date.now();
        // 첫 마디를 뗄 때까지 지루하지 않게 로그를 찍어줍니다.
        let waitingTicker: ReturnType<typeof setInterval> | null = setInterval(() => {
          if (!firstTokenReceived) {
            const elapsed = ((Date.now() - waitStartMs) / 1000).toFixed(1);
            onTrace?.(`[stream] waiting for first token... ${elapsed}s`);
          }
        }, 1200);

        const stopWaitingTicker = () => {
          if (waitingTicker) {
            clearInterval(waitingTicker);
            waitingTicker = null;
          }
        };

        try {
          // AI가 보내주는 답변 조각들을 받아 실시간으로 화면에 뿌려줘요!
          for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text) {
              if (!firstTokenReceived) {
                firstTokenReceived = true;
                onTrace?.('[stream] first token received');
                stopWaitingTicker();
              }
              fullText += text;
              if (onStream) onStream(text);
            }
          }
        } finally {
          stopWaitingTicker();
        }

        if (!fullText.trim()) {
          throw new Error('AI 응답이 비어 있습니다.');
        }

        onTrace?.(`[stream] complete. chars=${fullText.length}`);
        return { text: fullText, model: modelName };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        attemptErrors.push(`[${modelName}] ${msg}`);
        onTrace?.(`[Gemini] ${modelName} failed: ${msg}`);
      }
    }
  }

  // 모든 시도가 실패했을 때의 에러 처리
  const allErrors = attemptErrors.slice(0, 4).join(' | ');
  if (allErrors.includes('429') || allErrors.toLowerCase().includes('quota')) {
    const quotaMsg = "⚠️ [API 할당량 초과] 구글 Gemini API의 무료 사용량 한도를 다 썼어요! 1분 뒤에 다시 시도하시거나, 내일 초기화되면 사용해 주세요. (또는 다른 API 키를 등록해 보세요!)";
    onTrace?.(`[CRITICAL] ${quotaMsg}`);
    throw new Error(quotaMsg);
  }

  throw new Error(`All Gemini model attempts failed: ${allErrors}`);
}

/**
 * [기능: 페이지별 AI 분석 오케스트레이터]
 * 교재 한 페이지를 분석하는 전체 과정을 조율하는 함수입니다.
 * 1. 텍스트를 정리하고 적절한 크기로 자릅니다.
 * 2. 페이지 유형을 파악하고 AI에게 줄 '지시문(Prompt)'을 작성합니다.
 * 3. AI에게 요청을 보내서 답변을 받아옵니다.
 * 4. 답변을 기획 의도에 맞게 최종적으로 가공(Post-processing)합니다.
 */
export async function analyzePageWithAI(
  text: string,
  pageNumber: number,
  totalPages: number,
  reference: ReferenceData | null,
  imageBase64?: string,
  prevPageText?: string,
  onStream?: (chunk: string) => void,
  onTrace?: AnalysisTraceCallback,
  referencePairs?: ReferencePair[]
): Promise<PageAnalysis | null> {
  try {
    // 너무 긴 텍스트는 AI가 힘들어하니 적당히 자릅니다.
    const safeText = text?.slice(0, 8000) || '';
    const safePrevPageText = prevPageText?.slice(0, 2400) || '';
    const safeReferenceContent = reference?.content?.slice(0, 6000) || '';

    // [NEW] 레퍼런스 예시 포맷팅
    const referenceExamples = referencePairs && referencePairs.length > 0
      ? `
[분석 스타일 가이드 (Few-shot Examples)]
우리는 아래와 같은 깊이와 톤으로 분석하는 것을 선호한다. 아래 예시를 철저히 벤치마킹하여 출력하라.

${referencePairs.map((ref, idx) => `
--- [Example ${idx + 1}: ${ref.name}] ---
INPUT TEXT (원문 일부):
${ref.sourceText.slice(0, 300)}...

IDEAL OUTPUT (이상적인 분석):
${JSON.stringify({
        summary: ref.analysis.summary,
        explanationStrategy: ref.analysis.explanationStrategy,
        questions: ref.analysis.questions.slice(0, 1) // 예시는 짧게
      }, null, 2)}
---------------------------------------
`).join('\n')}
`
      : '';

    const isTopicExplorationPage = isTopicExplorationHint(safeText);
    const isWritingPlanningPage = !isTopicExplorationPage && isWritingPlanningHint(safeText);
    const isSummaryStructurePage = !isWritingPlanningPage && !isTopicExplorationPage && isSummaryStructureHint(safeText);
    const isHavrutaExcerptPage = isHavrutaExcerptHint(safeText);
    const isPoemAnalysisPage = isPoemAnalysisHint(safeText);
    const isNonfictionPassage = isNonfictionPassageHint(safeText);
    const isshortanswerquestion = isShortAnswerQuestionHint(safeText);
    const isLessonPlanPage = isLessonPlanHint(safeText);

    const isCoverPage = pageNumber === 1 || /(표지|차례|머리말|일러두기|Title Page)/i.test(safeText.slice(0, 100)); // 1페이지거나 초반에 표지 관련 단어 등장 시

    // [CURRICULUM] 학년 및 작품 정보 자동 감지
    const curriculumInfo = detectCurriculumInfo(safeText);
    const curriculumPrompt = getCurriculumPrompt(curriculumInfo);

    onTrace?.(`[analyze] preparing prompt for page ${pageNumber} (Grade: ${curriculumInfo.grade}, Work: ${curriculumInfo.work?.title || 'None'})`);
    onTrace?.(`[analyze] flags summary=${isSummaryStructurePage} writing=${isWritingPlanningPage} havruta=${isHavrutaExcerptPage} nonfiction=${isNonfictionPassage}`);

    const compactPrompt = `
${referenceExamples}

너는 국어 수업용 페이지 분석기다.
입력된 텍스트와 이미지를 바탕으로 아래 JSON만 출력하라. 마크다운은 금지한다.

페이지 정보:
- 전체 페이지: ${totalPages}
- 현재 페이지: ${pageNumber}
- 이전 지문(후보): ${safePrevPageText || '없음'}
- 본문 텍스트: ${safeText || '없음(이미지 중심 분석)'}
- 참고자료: ${safeReferenceContent ? safeReferenceContent.slice(0, 1200) : '없음'}

[학습 단계 및 작품 맞춤 분석 규칙]
감지된 단계: **${curriculumInfo.grade}단계**
감지된 작품: **${curriculumInfo.work?.title || '일반 지문'}**
(아래의 맞춤형 분석 가이드를 최우선으로 적용합니다.)

${curriculumPrompt}

- [CRITICAL] 텍스트가 아무리 길어도 절대 생략(말줄임표)하거나 누락하지 마라.
- 대신, 불필요한 수식어를 제거하고 핵심 의미를 유지하며 최대한 압축적으로(High Density) 요약하라.
- [OUTPUT STATS] 다음 필드별 제약 조건을 반드시 지켜라:
  1. question: 의미 훼손 없이 원문 그대로 인식하여 표시.
  2. bestAnswer: 핵심 정보를 모두 담되 **최대 2줄(약 100자)**로 농축.
  3. explanation: 정답을 도출해 내는 방법에 대한 설명을 **최대 1줄**로 요약.
- 인쇄 시 A4 1페이지 내에 모든 내용이 안착될 수 있도록 전체 출력물 밀도를 높여라.
- backgroundKnowledge: content는 핵심 내용만 요약하여 공백 포함 최대 150자 이내로 작성.
- [PAGE N SOURCE] 라벨이 있으면 해당 본문을 우선 근거로 사용할 것.

★★ [페이지 의도 반영 원칙]
- 분석 전, 이 페이지가 교재 안에서 왜 존재하는지(교육적 의도·목표)를 먼저 파악하라.
  예) "발표 기록" 빈칸 → 동료 글의 장점을 발견·수집하고 자기 글에 반영하는 것이 목적.
  예) 개념도/마인드맵 → 단원 전체 구조를 시각적으로 조망하는 것이 목적.
  예) 산문 본문만 실린 페이지 → 텍스트를 깊이 읽고 서로 질문하며 대화하는 것이 목적.
- summary, questions, lecturerGuide, backgroundKnowledge 모든 필드가 파악된 의도에 봉사해야 한다.
- 페이지 내용이 거의 빈칸이더라도, 해당 활동의 의도와 목적을 유추하여 의미 있는 가이드를 생성하라.

[pageType 분류 가이드 - "이 페이지로 무엇을 하는가(학습 활동)" 기준으로 분류하라]

★ general은 최후의 수단이다. 아래 활동 타입 중 하나라도 해당되면 반드시 그 타입을 선택하라.
★ 교재 페이지에는 "하브루타", "시 분석", "주관식" 같은 지시 라벨이 없다. 본문 내용의 형태와 구조만 보고 판단하라.

★★ havruta vs poem 구분 핵심 규칙:
- 긴 문단의 산문(이야기·대화·서술)이 있으면 → havruta. 시인 이름, 시 제목 없이 이야기체 텍스트만 있으면 절대 poem이 아니다.
- poem은 오직: 시인 이름이 명시되어 있거나, 짧은 행으로 나뉜 운문 형식이 페이지의 주된 내용일 때만.
- 산문 속에 시 한 편이 인용되어 있더라도, 페이지 대부분이 이야기 산문이면 → havruta.

- havruta: 산문 작품의 본문이 여러 문단으로 실려 있는 페이지. 짧은 주제 키워드(1~5단어)가 포함되기도 한다. 별도의 분석 지시문이나 문제 번호 없이 작품 본문(대사, 서술, 장면 묘사)이 그대로 실려 있으면 havruta.
- poem: 시, 시조, 가사 등 운문 작품이 페이지의 주된 내용. 반드시 짧은 행으로 나뉘고 연(스탠자) 구분이 있는 운문 형태여야 함. 시인 이름이나 작품명이 명시되어 있는 경우.
- short-answer: 번호 매겨진 주관식/서술형 문제가 명시적으로 있을 때.
- nonfiction: 글자수 표시(예: "1200자", "약 800자")가 있고, 주제 키워드 없이 비문학 본문만 실린 지문 페이지. 왼쪽 상단에 빈칸이 있고, 사진/그림이 포함되기도 함. 다음 페이지에 주관식 문제가 이어지는 구조.
- summary: 요약 및 구조화 활동
- topic-exploration: 글쓰기 전 소재/글감 찾기 및 아이디어 발상
- planning: 글쓰기 기획(개요 작성, 구조 설계)
- cover: 교재 표지, 차례, 머리말
- lesson-plan: 수업 계획, 단원 개관, 학습 목표, 개념도/마인드맵(문학·비문학·쓰기 등 영역 간 관계를 보여주는 다이어그램), 단원 구조도
- general: 위 어느 유형에도 전혀 해당하지 않을 때만 사용. 산문 본문이 있으면 general이 아니다.

[시스템 사전 분석 힌트 (참고용, 최종 판단은 본문 내용 기반으로)]
교재 표지 힌트: ${isCoverPage ? 'YES' : 'NO'}
수업 계획 힌트: ${isLessonPlanPage ? 'YES' : 'NO'}
주관식 문제 힌트: ${isshortanswerquestion ? 'YES' : 'NO'}
비문학 지문 힌트: ${isNonfictionPassage ? 'YES' : 'NO'}
요약/구조화 힌트: ${isSummaryStructurePage ? 'YES' : 'NO'}
시 해석 힌트: ${isPoemAnalysisPage ? 'YES' : 'NO'}
하브루타 발췌문 힌트: ${isHavrutaExcerptPage ? 'YES' : 'NO'}
글감 탐구 힌트: ${isTopicExplorationPage ? 'YES' : 'NO'}
글쓰기 기획 힌트: ${isWritingPlanningPage ? 'YES' : 'NO'}


${isCoverPage ? `
교재 표지(Cover) 페이지 전용 출력 규칙:
- pageType은 'cover'로 설정.
- summary는 책 제목과 저자, 출판사 정보를 포함하여 책의 전체적인 분위기를 3~4문장으로 소개.
- questions는 2개만 작성:
  1. "표지 탐색: 제목과 삽화를 보고 이 책의 핵심 소재(키워드) 3가지를 추측해 볼까요?"
  2. "내용 예상: 주인공은 어떤 상황에 처해 있을지, 이야기는 어떻게 전개될지 상상하여 이야기해 보세요."
- bestAnswer: 정답이 없는 열린 질문이므로, 학생들의 다양한 상상력을 자극할 수 있는 예시 답변 작성.
- explanation: 책을 읽기 전 기대감을 높이고 배경지식을 활성화하는 질문 의도 설명.
- lecturerGuide:
  - overview: "표지 읽기를 통한 동기 유발 및 배경지식 활성화 수업"
  - openingScript: "자, 오늘은 새로운 책 [책 제목]을 만나는 날입니다! 표지 그림이 어떤가요? 어떤 이야기가 숨어 있을지 같이 한번 살펴볼까요?"
  - steps:
    1. [관찰] 표지 그림과 제목 자세히 살펴보기
    2. [상상] 등장인물과 배경 추측하기
    3. [연결] 작가 소개 및 시대적 배경 간단히 훑어보기
- backgroundKnowledge:
  - title: "작품의 시대적/문화적 배경 (또는 작가 소개)"
  - content: 작가에 대한 흥미로운 일화나 작품 배경이 되는 시대의 주요 특징을 중학생(C단계) 수준에 맞춰 150자 내외로 요약.
- studentWorksheet:
  - keyConcepts: ["표지 읽기", "배경지식", "추론하기"]
` : ''}


${isLessonPlanPage ? `
수업 계획 및 구조(Lesson Plan) 페이지 전용 출력 규칙:
- pageType은 'lesson-plan'으로 설정.
- ★ 먼저 이 페이지의 구체적 역할을 파악하라 (예: 단원 개관, 개념도/마인드맵, 학습 목표 제시, 차시 안내 등).
- summary는 이 페이지가 보여주는 구조/관계/목표를 반영하여 요약. 개념도라면 영역 간 관계와 연결을 설명.
- questions는 2개만 작성:
  1. 이 페이지의 핵심 구조/관계를 이해하기 위한 질문 (예: 개념도의 영역 간 관계, 학습 목표의 의미)
  2. 앞으로의 학습 여정과 연결하는 질문
- bestAnswer: 교재에 제시된 구조/목표를 바탕으로 구체적으로 서술.
- explanation: 이 페이지를 통해 학생이 얻어야 할 전체 조망 능력에 대한 설명.
- lecturerGuide:
  - overview: "단원 학습 목표 제시 및 수업 로드맵 안내"
  - openingScript: "이번 시간에는 우리가 [작품명/주제]를 통해 무엇을 배울지, 어떤 재미있는 활동들이 기다리고 있는지 지도를 펼쳐보겠습니다."
  - steps:
    1. [목표] 학습 목표 명확히 인지하기
    2. [흐름] 주요 활동 순서와 내용 파악하기
- backgroundKnowledge:
  - title: "단원 개관 (Why We Learn)"
  - content: 이 단원을 배우는 이유와 우리 삶에 주는 의미를 150자 내외로 동기 부여형 요약.
- studentWorksheet:
  - keyConcepts: ["학습 목표", "수업 구조", "핵심 활동"]
` : ''}

${isshortanswerquestion ? `
주관식 문제 풀기 페이지 전용 출력 규칙:
- pageType은 'short-answer'로 설정.
- questions는 정확히 교재의 문제 개수와 텍스트 그대로 작성.
- bestAnswer는 지문에서 찾아서 작성.
- explanation은 지문을 어떻게 분석하며 읽어야 정답을 쉽게 찾을 수 있는지 조언 **최대 1줄**로 설명.
- lecturerGuide는 지문 분석 및 문제 풀이 지도 전략 중심으로 작성.
` : ''}

${isNonfictionPassage ? `
비문학 지문(Nonfiction) 페이지 전용 출력 규칙:
- pageType은 'nonfiction'으로 설정.
- ★ 이 페이지의 목적: 다음 페이지 주관식 문제를 풀기 위한 비문학 독해 능력 향상. 지문 내용 질문은 뒷 페이지에서 다루므로, 여기서는 구조적 읽기 방법론과 독해 전략에 집중.
- summary는 지문의 주제와 핵심 논지를 요약.
- questions는 독해력·문해력 향상을 위한 구조적 읽기 방법론 질문 3개 (내용 질문이 아닌 독해 전략 질문):
  1번 질문 (구조 파악 전략): "이 글을 효과적으로 읽기 위해, 각 문단의 핵심 키워드에 어떻게 밑줄을 치고 문단별 소주제를 정리할 수 있을까요?"
  2번 질문 (논리 흐름 독해): "글쓴이의 주장이 어떤 논리적 흐름(예: 문제제기→원인분석→해결방안, 또는 정의→분류→예시)으로 전개되는지 파악하는 방법은?"
  3번 질문 (비판적 읽기): "이 글을 읽으며 어떤 부분에서 근거의 타당성을 검토하거나, 다른 관점을 떠올려볼 수 있을까요?"
- bestAnswer는 해당 지문에 적용할 수 있는 구체적인 독해 방법론과 전략을 서술. 단순 내용 답변이 아니라 "이렇게 읽어라"는 가이드.
- explanation은 이 지문을 구조적으로 읽기 위한 핵심 독해 포인트 **최대 1줄** (예: "인과관계 접속어 중심으로 논리 흐름 추적", "각 문단 첫 문장에서 소주제 찾기").
- lecturerGuide는 비문학 지문 독해 전략 코칭 중심 (구조 파악법, 핵심어 표시법, 문단 요지 정리법, 논리 흐름 시각화 등).
- backgroundKnowledge: 지문의 주제 분야에 대한 배경지식 150자 이내.
- studentWorksheet: keyConcepts는 지문의 핵심 개념어 3개.
` : ''}

${isPoemAnalysisPage ? `
운문 문학(시/가사) 해석 페이지 전용 출력 규칙:
- questions는 정확히 4개만 작성.
- 1번 question: "이 작품(시/가사)의 제목은 어떤 의미를 담고 있으며, 핵심 주제는 무엇인가요?"
- 2번 question: "화자(노래하는 이)는 현재 어떤 상황에 처해 있으며, 어떤 마음(정서)을 느끼고 있나요?"
- 3번 question: "작품에 쓰인 핵심 시어(가사)나 표현법은 어떤 상징적인 의미를 가지고 있나요?"
- 4번 question: "이 작품을 읽고 어떤 생각이 들었나요? 나의 삶이나 경험과 연결하여 감상평을 적어보세요(2~3문장)."
- bestAnswer는 단순 문제풀이가 아니라 작품에 대한 깊이 있는 감상이어야 함.
- lecturerGuide는 운문 문학 감상 수업 운영 중심으로 작성.
` : ''}

${isSummaryStructurePage ? `
요약/구조화 페이지 전용 출력 규칙:
- pageType은 'summary'로 설정.
- questions는 정확히 2개만 작성.
- 1번 question: "지문 요약(4~5문장)"
- 2번 question: "지문 구조화(문단별 소주제/핵심어)"
- bestAnswer는 문제풀이가 아니라 요약문/구조화 결과여야 함.
- lecturerGuide는 요약/구조화 수업 운영 중심으로 작성.
` : ''}

[pageType을 'havruta'로 분류한 경우, 반드시 아래 출력 규칙을 따를 것]
- questions는 반드시 4개. 교재 본문의 발췌문 문단을 순서대로 활용하여 작성:
  1번 question: 첫번째 발췌문 문단의 내용에 기반하여, 현재 우리 삶과 관련된 일상적이고 편안한 질문. 학생의 경험이나 감정과 연결되는 질문.
  2번 question: 두번째 발췌문 문단의 내용에 기반하여, "왜?", "어떤 의미가 있을까?" 등 깊이 있는 사고를 유도하는 철학적 질문.
  3번 question: 세번째 발췌문 문단의 내용에 기반하여, 인간, 사회, 삶의 가치와 연결하는 인문학적 질문.
  4번 question: 네번째 발췌문 문단의 내용에 기반하여, 다양한 관점을 요구하는 생각 확장 질문. "반대로 생각해보면?", "다른 입장에서 보면?" 등.
  (발췌문이 4개 미만이면 있는 문단을 나누어 활용)
- question은 선생님이 학생에게 직접 말하는 따뜻하고 자연스러운 말투로 개방형 질문. 학술적 분석 용어(형상화, 비판적 인식, 시대적 의미 등) 사용 금지.
- bestAnswer는 학생이 선생님의 질문에 실제로 대답하는 자연스러운 말투로 서술. 딱딱한 서술이 아니라 진짜 학생이 말할 법한 표현으로.
- explanation은 학생의 답변에 대해 조금 더 깊이 있게 생각해 보도록 유도하는 선생님의 따뜻한 지도 한마디.
- instructorScript와 lecturerGuide는 학생들과 짝을 지어 묻고 답하는 하브루타 수업 진행 중심으로 작성.

${isWritingPlanningPage ? `
글쓰기 기획(구조설계) 페이지 전용 출력 규칙:
- 이 페이지는 "두 페이지 앞 지문 요약/구조화"가 목적이 아님.
- ★ 먼저 이 페이지의 글쓰기 활동 목적을 파악하라 (예: 개요 짜기, 서론-본론-결론 설계, 문단 구성 연습, 글감 조직화 등).
- pageType은 'planning'으로 설정.
- questions는 해당 활동 목적에 맞는 글쓰기 기획 질문 4개 작성.
- 질문은 반드시 글 구조 설계 → 개요 작성 → 세부 내용 구성 순서를 반영.
- bestAnswer는 문제 정답이 아니라 "작성 계획/기획안" 형태로 작성.
- lecturerGuide와 instructorScript는 이 활동의 교육적 의도를 달성하기 위한 글쓰기 구조화 코칭 중심으로 작성.
` : ''}

${isTopicExplorationPage ? `
글감(Topic) 탐구 및 발상 페이지 전용 출력 규칙:
- 이 페이지는 본격적인 글쓰기 전, 소재를 찾고 생각을 넓히는 단계임.
- ★ 먼저 이 페이지의 구체적 활동 목적을 파악하라 (예: 글감 발굴, 동료 글 감상 후 좋은 표현 수집, 경험 떠올리기, 주제 관련 자료 조사 등).
- pageType은 'topic-exploration'으로 설정.
- summary는 이 페이지의 활동 의도와 핵심 글감/생각할 거리를 요약.
- questions는 페이지의 활동 목적에 맞는 **5개** 질문 작성:
  - 빈칸 워크시트인 경우: 해당 활동을 수행하기 위한 안내 질문을 생성.
  - 교재에 질문이 있는 경우: 가장 흥미롭거나 중요한 5개를 선별.
- bestAnswer는 학생들의 다양한 생각 예시로, 활동 목적에 부합하게 작성.
- lecturerGuide는 이 활동의 의도를 달성하기 위한 구체적 수업 운영 가이드로 작성.
` : ''}

추천 연계 자료(recommendedResources) 출력 규칙:
- 실제 존재하는 것으로 서로 다른 종류의 자료를 4개 이내로 제안할 것.
- [도서]는 소설을 제외하고 교재의 핵심 주제나 가치를 공유하는 **인문, 사회, 과학, 예술, 에세이 등 다양한 비문학/실용서** 장르를 우선 추천하여 학생의 시야를 넓혀줄 것.
- [영상]은 유튜브에서 쉽게 찾을 수 있는 다큐멘터리, 전문가 강연, 예술 공연 실황 등을 우선 고려할 것.
- [이미지] 웹에서 쉽게 검색할 수 있는 명화, 사진, 일러스트 등을 우선 고려할 것.
- [기타]는 위에서 언급되지 않은 다양한 종류의 자료로 웹에서 검색하기 용이한 것을 우선으로 함.  

반드시 아래 필드를 포함:
{
  "pageType": "general|poem|short-answer|nonfiction|havruta|topic-exploration|planning|cover|lesson-plan|summary",
  "summary": "한 문단 요약",
  "explanationStrategy": {
    "coreConcept": "핵심 개념",
    "explanationSteps": ["단계1","단계2","단계3"]
  },
  "keyPoints": [{"title":"핵심1","description":"설명","teacherTip":"지도 팁"}],
  "questions": [{"question":"질문","bestAnswer":"모범답안","explanation":"해설"}],
  "instructorScript": "일타강사의 수업 대본",
  "lecturerGuide": {
    "overview": "수업 개요",
    "steps": [{"phase":"도입","instruction":"진행 방법"}],
    "openingScript": "오프닝 멘트"
  },
  "backgroundKnowledge": {"title":"배경지식","content":"설명"},
  "studentWorksheet": {
    "keyConcepts": ["개념 1", "개념 2"]
  },
  "keywords": ["키워드1","키워드2"],
  "recommendedResources": [
    {"type": "영상|도서|사진", "title": "참고자료"}
  ]
}`;

    const parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [{ text: compactPrompt }];

    if (imageBase64 && imageBase64.includes(',')) {
      onTrace?.('[analyze] image attached');
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBase64.split(',')[1],
        },
      });
    }

    let parsed: ParsedAnalysis | null = null;
    let usedModel = DEFAULT_MODEL;
    let lastError: unknown = null;

    // [단계 3: 분석 요청] 최대 3번까지 재시도합니다. (이미지 분석이 실패하면 텍스트만으로 다시 시도하기도 해요!)
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        onTrace?.(`[analyze] attempt ${attempt}/3 start`);
        const { text: responseText, model } = await generateWithFallback(parts, onStream, onTrace);
        usedModel = model;
        onTrace?.('[analyze] stream ended. parsing JSON...');

        console.group(`[Gemini] Page ${pageNumber} 분석 시도 ${attempt}`);
        console.log(`- Model: ${usedModel}`);
        console.log(`- Raw Response Length: ${responseText?.length || 0}`);
        console.groupEnd();

        // AI가 보낸 글자 뭉치에서 JSON 데이터만 쓱 뽑아냅니다.
        parsed = extractJsonObjectFromResponse(responseText) as ParsedAnalysis;
        onTrace?.('[analyze] JSON parsed successfully');
        break;
      } catch (error) {
        lastError = error;
        onTrace?.(`[analyze] attempt ${attempt} failed: ${error instanceof Error ? error.message : String(error)}`);
        console.warn(`[Gemini] 시도 ${attempt} 실패 (page ${pageNumber}):`, error);

        const errorMessage = error instanceof Error ? error.message : String(error);
        // 이미지가 너무 커서 타임아웃이 나면, 다음 시도에서는 이미지를 빼고 요청해서 성공 확률을 높입니다.
        if (parts.length > 1 && (attempt === 1 || /Headers Timeout|timed out|Failed to fetch|ERR_FAILED/i.test(errorMessage))) {
          onTrace?.('[analyze] retrying without image payload to improve stability');
          parts.splice(1, 1);
        }

        if (attempt < 3) {
          await sleep(500 * attempt);
        }
      }
    }

    if (!parsed) {
      throw lastError instanceof Error ? lastError : new Error('AI 분석을 3회 시도했지만 실패했습니다.');
    }

    const normalizedQuestions = (parsed.questions || []).map((q: { question?: string; bestAnswer?: string; explanation?: string } | string) => {
      if (typeof q === 'object' && q !== null) {
        return {
          question: toSingleLine((q as { question?: string }).question || ''),
          bestAnswer: toSingleLine((q as { bestAnswer?: string }).bestAnswer || ''),
          explanation: toSingleLine((q as { explanation?: string }).explanation || ''),
        };
      }
      return {
        question: toSingleLine(q as string || ''),
        bestAnswer: '',
        explanation: '',
      };
    });

    const forcedSummaryQuestions = isSummaryStructurePage
      ? [
        {
          question: '지문을 읽고 전체 내용을 4~5문장으로 요약해 볼까요?',
          bestAnswer: toSingleLine(
            normalizedQuestions[0]?.bestAnswer
            || parsed.summary
            || parsed.keyPoints?.map(k => k.description || '').filter(Boolean).slice(0, 2).join(' ')
            || ''
          ),
          explanation: toSingleLine(
            normalizedQuestions[0]?.explanation
            || '이전 지문의 핵심 사건, 인물 변화, 주제 문장을 근거로 요약함.'
          )
        },
        {
          question: '전체 글의 흐름을 문단별 소주제와 핵심어로 구조화해 보세요.',
          bestAnswer: toSingleLine(
            normalizedQuestions[1]?.bestAnswer
            || (parsed.explanationStrategy?.explanationSteps || []).join(' / ')
            || parsed.explanationStrategy?.coreConcept
            || ''
          ),
          explanation: toSingleLine(
            normalizedQuestions[1]?.explanation
            || '이전 지문을 도입-전개-전환-결말 흐름으로 구분해 소주제와 핵심어를 정리함.'
          )
        }
      ]
      : normalizedQuestions;

    const forcedHavrutaQuestions = isHavrutaExcerptPage
      ? buildHavrutaQuestions(forcedSummaryQuestions, parsed.keyPoints || [], parsed.summary || '')
      : forcedSummaryQuestions;

    const effectiveIsPoemPage = isPoemAnalysisPage || parsed.pageType === 'poem';

    const forcedPoemQuestions = effectiveIsPoemPage
      ? buildPoemAnalysisQuestions(forcedHavrutaQuestions)
      : forcedHavrutaQuestions;

    const forcedTopicExplorationQuestions = isTopicExplorationPage
      ? buildTopicExplorationQuestions(forcedPoemQuestions, parsed.summary || '')
      : forcedPoemQuestions;

    // pageType 결정: 표지 → 하브루타 힌트(poem 오버라이드) → AI 분류 → AI general일 때 클라이언트 힌트 보조
    const validPageTypes = ['general', 'poem', 'short-answer', 'nonfiction', 'havruta', 'topic-exploration', 'planning', 'cover', 'lesson-plan', 'summary'];
    const rawAiPageType = parsed.pageType || 'general';
    const aiPageType = validPageTypes.includes(rawAiPageType) ? rawAiPageType : 'general';
    const resolvedPageType = (
      isCoverPage ? 'cover'
        : (isNonfictionPassage ? 'nonfiction'
          : (isHavrutaExcerptPage ? 'havruta'
            : (aiPageType !== 'general' ? aiPageType
              : (effectiveIsPoemPage ? 'poem'
                : (isLessonPlanPage ? 'lesson-plan'
                  : (isTopicExplorationPage ? 'topic-exploration'
                    : (isWritingPlanningPage ? 'planning'
                      : (isSummaryStructurePage ? 'summary'
                        : (isshortanswerquestion ? 'short-answer'
                          : 'general')))))))))
    ) as PageAnalysis['pageType'];

    const analysis: PageAnalysis = {
      pageType: resolvedPageType,
      summary: parsed.summary || '',
      explanationStrategy: {
        coreConcept: parsed.explanationStrategy?.coreConcept || '',
        explanationSteps: parsed.explanationStrategy?.explanationSteps || [],
      },
      keyPoints: (parsed.keyPoints || []).map((p: { title?: string; description?: string; teacherTip?: string }) => ({
        title: p.title || '',
        description: p.description || '',
        teacherTip: p.teacherTip || '',
      })),
      questions: forcedTopicExplorationQuestions,
      instructorScript: parsed.instructorScript || '',
      lecturerGuide: {
        overview: parsed.lecturerGuide?.overview || '',
        steps: (parsed.lecturerGuide?.steps || []).map((s: { phase?: string; instruction?: string }) => ({
          phase: s.phase || '',
          instruction: s.instruction || '',
        })),
        openingScript: parsed.lecturerGuide?.openingScript || '',
      },
      backgroundKnowledge: {
        title: parsed.backgroundKnowledge?.title || '',
        content: parsed.backgroundKnowledge?.content || '',
      },
      studentWorksheet: {
        keyConcepts: (parsed.studentWorksheet?.keyConcepts || (parsed.keyPoints || []).map(k => k.title)).filter((k): k is string => !!k).slice(0, 3),
      },
      keywords: parsed.keywords || [],
      resources: [],
      recommendedResources: (parsed.recommendedResources || []).map((r: { type?: string; title?: string }) => ({
        type: r.type || '',
        title: r.title || '',
      })),
    };
    onTrace?.('[analyze] structured result built');


    // [단계 4: 후처리 - 요약/구조화]
    // 요약 페이지라면 AI의 답변을 더 예쁘고 전문적인 수업용 말투로 다듬어줍니다.
    if (isSummaryStructurePage) {
      onTrace?.('[analyze] applying summary/structure post-processing');
      const summaryLine = toSingleLine(analysis.summary);
      const overviewLine = toSingleLine(analysis.lecturerGuide.overview);
      // 요약이랑 수업 개요가 너무 비슷하면 강제로 기획팀이 정한 '정석 문구'를 넣어줘요.
      const overviewLooksLikeSummary =
        !overviewLine ||
        /문제\s*풀이|정답\s*해설/i.test(overviewLine) ||
        (summaryLine.length > 0 && (overviewLine === summaryLine || overviewLine.includes(summaryLine.slice(0, 40))));

      if (overviewLooksLikeSummary) {
        analysis.lecturerGuide.overview =
          '핵심문장 표시 -> 공통 키워드 묶기 -> 4~5문장 요약 작성 -> 문단 구조화 순서로 진행하는 요약/구조화 훈련 수업입니다.';
      }

      analysis.explanationStrategy.coreConcept =
        '지문의 보물(핵심 정보)을 찾아 한눈에 쏙 들어오게 정리하는 마법';
      analysis.explanationStrategy.explanationSteps = [
        '지문에서 가장 중요한 단어와 중심 문장에 밑줄 긋기',
        '문단별 내용을 나만의 언어로 짧고 명확하게 줄이기',
        '줄인 내용들을 연결해 4~5문장의 멋진 요약글 만들기',
        '글의 흐름을 한눈에 볼 수 있게 그림이나 표로 그려보기',
      ];

      analysis.summary = '긴 지문의 핵심을 보물찾기하듯 찾아내어 짧게 줄여보고, 글의 전체 모습을 그림 그리듯 구조화하는 과정입니다.';

      analysis.keyPoints = [
        {
          title: '핵심 내용 찾기',
          description: '문단마다 가장 중요한 문장을 찾은 뒤, 꼭 필요한 내용만 남겨 4~5문장으로 다시 써봅니다.',
          teacherTip: '학생이 긴 사례를 다 적으려고 하면 "이 문장이 없어도 뜻이 통하는지"를 생각하며 지우게 도와주세요.',
        },
        {
          title: '글의 뼈대 그리기',
          description: '문단별로 중요한 단어를 뽑아 이야기의 흐름(시작-중간-끝)에 따라 정리해 봅니다.',
          teacherTip: '단어와 단어를 화살표로 연결해 보게 하면 글의 흐름을 더 쉽게 이해할 수 있습니다.',
        },
      ];

      analysis.lecturerGuide.steps = [
        {
          phase: '중요한 단어 찾기',
          instruction: '지문에서 여러 번 나오는 단어와 주인공의 생각을 나타내는 문장에 밑줄을 긋게 하세요.',
        },
        {
          phase: '요약 대장 되기',
          instruction: '문단별로 딱 한 줄씩 만든 뒤, 그것들을 모아 멋진 요약글로 완성하게 하세요.',
        },
        {
          phase: '생각 지도 그리기',
          instruction: '표나 화살표를 사용해 글 전체의 내용을 한눈에 들어오게 정리하게 하세요.',
        },
      ];

      if (!toSingleLine(analysis.lecturerGuide.openingScript)) {
        analysis.lecturerGuide.openingScript =
          '여러분! 오늘은 복잡한 글을 아주 쉽고 간단하게 정리하는 "요약 마술사"가 되어볼까요?';
      }

      analysis.instructorScript = [
        '오늘 수업의 목표는 어려운 글을 나만의 언어로 짧고 명확하게 정리하는 연습을 하는 것이에요.',
        '1단계: 각 문단에서 가장 중요한 단어와 문장을 찾아 표시하게 해주세요.',
        '2단계: 찾은 내용들을 연결해서 4~5문장 정도로 아주 짧은 요약글을 만들게 하세요.',
        '3단계: 글이 어떤 순서로 진행되는지 표나 화살표로 그려보며 전체 모습을 익히게 하세요.',
        '지도 팁: 아이들이 사례에만 집중하면 "진짜 하고 싶은 말"이 무엇인지 질문하며 핵심에 집중하도록 도와주세요.'
      ].join(' ');
    }

    // [단계 4: 후처리 - 하브루타]
    // 하브루타 페이지라면 질문과 답변을 '나-우리-사회'로 확장해서 더 깊은 생각거리를 만들어줘요.
    // AI 분류 또는 클라이언트 힌트 어느 쪽이든 'havruta'로 판정되면 후처리 실행
    if (analysis.pageType === 'havruta') {
      onTrace?.('[analyze] applying havruta post-processing');
      analysis.summary =
        '이야기 속 중요한 질문을 시작으로 내 경험과 우리 주변, 그리고 세상을 연결해 깊고 넓게 대화하며 생각하는 힘을 기르는 시간입니다.';

      analysis.explanationStrategy.coreConcept =
        '질문으로 마음 열기 → 내 경험과 연결하기 → 우리 주변과 세상으로 생각 넓히기 → 작은 실천 약속하기';
      analysis.explanationStrategy.explanationSteps = [
        '글 속에서 가장 중요한 문장을 찾아 밑줄 긋기',
        '그 문장을 바탕으로 나/우리/세상의 관점 질문으로 바꾸기',
        '친구와 질문-답변을 나누며 왜 그렇게 생각했는지 근거 이야기하기',
        '나와 세상을 위해 오늘 할 수 있는 작은 일 하나 약속하기',
      ];

      analysis.lecturerGuide.overview =
        '이 수업은 책 내용을 공부하는 것을 넘어, 책을 통해 내 생각과 세상을 연결해 말하는 즐거운 대화 시간입니다.';
      analysis.lecturerGuide.steps = [
        {
          phase: '내 마음 들여다보기',
          instruction: '이야기 속의 고민을 내 학교생활이나 경험과 연결해 자유롭게 말하게 합니다.',
        },
        {
          phase: '친구와 생각 나누기',
          instruction: '우리 반이나 주변에서 일어나는 비슷한 일들을 찾아 친구와 질문을 주고받게 합니다.',
        },
        {
          phase: '세상과 약속하기',
          instruction: '사회 뉴스나 세상 이야기와 연결해 토론하고, 오늘부터 할 수 있는 작은 실천을 정하게 합니다.',
        },
      ];
      // 질문을 나→우리→세상→실천 대화형으로 변환
      analysis.questions = buildHavrutaQuestions(
        analysis.questions,
        analysis.keyPoints,
        analysis.summary
      );

      analysis.instructorScript = [
        '오늘은 책 속의 이야기가 "나의 이야기"가 되는 특별한 시간이에요.',
        '먼저 내 경험을 떠올려 보고, 그다음 우리 주변과 세상의 이야기로 넓혀서 질문을 만들어 봐요.',
        '마지막에는 우리가 함께할 수 있는 작은 실천 1가지를 정하며 대화를 마무리합시다.',
      ].join(' ');
    }

    // [단계 4: 후처리 - 글쓰기 기획] (하브루타 판정 시 스킵)
    if (isWritingPlanningPage && analysis.pageType !== 'havruta') {
      onTrace?.('[analyze] applying writing-planning compression');
      analysis.summary =
        '어려운 지문 분석을 넘어, 나만의 생각 그물을 짜고 멋진 글쓰기 계획을 세워보는 글쓰기 준비 운동입니다.';

      analysis.explanationStrategy.coreConcept =
        '생각 재료 모으기 → 관점 넓히기 → 글의 뼈대 세우기 → 첫 문단 도전 (4단계 글쓰기 준비)';
      analysis.explanationStrategy.explanationSteps = [
        '주제를 중심으로 떠오르는 글감들을 생각 그물로 그리기',
        '그 재료들을 나/우리/세상의 관점으로 연결해 질문 만들기',
        '시작-중간-끝이라는 이야기 순서에 맞춰 내용을 배치하기',
        '가장 멋진 첫 부분을 5문장 정도로 미리 써보기',
      ];

      analysis.keyPoints = [
        {
          title: '글감 모으기',
          description: '내 경험과 감정, 궁금한 점들을 "생각 그물"로 펼쳐서 글의 재료를 넉넉히 준비합니다.',
          teacherTip: '추상적인 단어만 쓰면 "언제 그런 느낌이 들었니?"라고 물어 구체적인 장면을 찾게 하세요.',
        },
        {
          title: '글의 뼈대(개요)',
          description: '모은 재료들을 글의 흐름에 따라 배치해서 읽기 편한 글의 구조를 만듭니다.',
          teacherTip: '각 문단에서 하고 싶은 말을 한 문장으로 먼저 정하게 하면 글쓰기가 훨씬 쉬워집니다.',
        },
      ];

      analysis.questions = buildWritingPlanningQuestions(analysis.questions, safeText);
      analysis.lecturerGuide.overview =
        '이 수업은 지문 분석에 머무는 것이 아니라, 학생이 스스로 한 편의 글을 완성하기 위한 설계도를 그리는 시간입니다.';
      analysis.lecturerGuide.steps = [
        {
          phase: '생각 대폭발',
          instruction: '주제어에서 가지를 뻗는 마인드맵으로 최대한 많은 글감을 찾게 합니다.',
        },
        {
          phase: '생각 넓히기',
          instruction: '찾은 재료들을 나/우리/세상의 이야기와 연결해 궁금한 점을 정하게 합니다.',
        },
        {
          phase: '뼈대와 첫 문장',
          instruction: '글의 전체 구조를 짜고, 가장 중요한 첫 부분을 직접 써보게 합니다.',
        },
      ];
      analysis.instructorScript = [
        '오늘은 우리가 멋진 작가가 되어 글쓰기 계획을 세워보는 시간이야.',
        '먼저 생각 그물로 글의 재료를 모으고, 그다음 나-우리-세상의 궁금증으로 넓혀보자.',
        '글의 뼈대를 세운 뒤에 첫 부분을 실제로 써보면 금방 한 편의 글이 완성될 거야!',
      ].join(' ');
    }

    // [단계 4: 후처리 - 시 해석]
    if (analysis.pageType === 'poem') {
      onTrace?.('[analyze] applying poem analysis post-processing');
      analysis.summary = '시인이 숨겨놓은 마음의 보물을 찾고, 시에 담긴 풍경과 느낌을 나만의 언어로 감상하는 시간입니다.';
      analysis.explanationStrategy.coreConcept = '시의 화자(말하는 이) 찾기 → 시의 분위기 느끼기 → 숨겨진 의미 풀기 → 내 마음과 연결하기';
      analysis.explanationStrategy.explanationSteps = [
        '제목을 보고 시인이 무슨 이야기를 하고 싶어 하는지 상상하기',
        '시는 어떤 기분(어조)으로 말하고 있는지 느껴보기',
        '어려운 비유나 상징을 우리가 잘 아는 쉬운 말로 바꿔보기',
        '이 시가 내 삶의 어떤 순간과 닮았는지 생각 나누기',
      ];
      analysis.keyPoints = [
        {
          title: '마음의 목소리',
          description: '시 속에서 누가, 어떤 기분으로 말하고 있는지 찾아보는 것이 시작이에요.',
          teacherTip: '학생들에게 시의 분위기를 형용사 3개로 먼저 찾아보게 하면 효과적입니다.',
        },
        {
          title: '의미의 꽃피우기',
          description: '시어는 겉모양보다 그 속에 담긴 시인의 마음을 읽는 것이 중요해요.',
          teacherTip: '모호한 표현은 그림이나 사진으로 시각화하여 상상력을 자극해 주세요.',
        },
      ];
      analysis.lecturerGuide.steps = [
        {
          phase: '시와 눈 맞추기',
          instruction: '시를 천천히 소리 내어 읽으며 어떤 기분이 드는지 느껴보게 합니다.',
        },
        {
          phase: '보물찾기',
          instruction: '시 속에 숨겨진 특별한 표현들과 화자의 마음을 함께 찾아봅니다.',
        },
        {
          phase: '나만의 감상',
          instruction: '이 시를 읽고 떠오르는 나만의 생각이나 장면을 친구들과 나눕니다.',
        },
      ];
      analysis.instructorScript = [
        '오늘은 시인이 숨겨놓은 보물찾기인 시 해석 시간이야.',
        '먼저 시의 목소리인 화자를 찾아보고, 그다음 상징적인 시어들을 우리만의 언어로 풀어보자.',
        '마지막에는 이 시가 나의 마음속 어떤 풍경과 닮았는지 이야기해 보자.',
      ].join(' ');

      analysis.questions = buildPoemAnalysisQuestions(analysis.questions);
    }

    // [단계 4: 후처리 - 주관식 문제]
    if (analysis.pageType === 'short-answer') {
      onTrace?.('[analyze] applying short answer question post-processing');
      analysis.summary = '지문 속 보물 같은 정보를 찾아내어 문제의 답변을 정확하게 쓰며 문해력과 독해력을 훈련하는 과정입니다.';
      analysis.explanationStrategy.coreConcept = '지문을 분석하며 읽고 기억하기 → 질문의 의도 읽기 → 지문 속 정답 단서 찾기 → 핵심어를 포함해 답 쓰기 → 정당한 이유 설명하기';
      analysis.explanationStrategy.explanationSteps = [
        '지문에서 핵심 키워드와 핵심 문장을 찾아 밑줄 그으며 읽고 기억하기',
        '문제가 나에게 무엇을 물어보는지 중요한 단어에 표시하기',
        '지문에 나온 단어와 문장을 사용해서 조리 있게 답안 쓰기',
        '왜 이 답이 맞는지 지문의 문장을 들어 친구에게 설명해 주기',
      ];
      analysis.keyPoints = [
        {
          title: '근거 기반 사고',
          description: '모든 정답의 열쇠는 지문 안에 있어요. 내 생각이 아니라 글 속의 단서를 찾는 것이 중요합니다.',
          teacherTip: '학생이 어려워하면 정답이 숨어있는 문단 번호를 슬쩍 알려주어 자신감을 키워주세요.',
        },
        {
          title: '핵심어 답안',
          description: '답을 길게 쓰는 것보다 꼭 필요한 단어를 넣었는지가 중요합니다.',
          teacherTip: '"이 단어는 꼭 들어가야 해!"라고 키워드를 미리 알려주시면 훨씬 좋은 답안이 나옵니다.',
        },
      ];
      analysis.lecturerGuide.steps = [
        {
          phase: '문제 탐색',
          instruction: '문제가 묻는 의도를 파악하고 답에 꼭 들어가야 할 내용을 정합니다.',
        },
        {
          phase: '보물찾기(지문)',
          instruction: '지문에서 정답의 단서가 되는 문장을 찾아 밑줄을 긋게 합니다.',
        },
        {
          phase: '설명 대장',
          instruction: '찾은 단서들을 연결해 멋진 문장으로 완성하고 모범답안과 비교해 봅니다.',
        },
      ];
      analysis.instructorScript = [
        '오늘은 우리가 지문 속에서 정답을 찾아내는 탐정이 되어볼 거예요.',
        '문제가 무엇을 묻는지 잘 보고, 지문 어느 곳에 정답의 열쇠가 숨어있는지 찾아 밑줄을 그어봐.',
        '정답을 쓸 때는 지문의 단어를 사용해서 아주 조리 있게 설명해 보자!',
      ].join(' ');

      analysis.questions = buildShortAnswerQuestions(analysis.questions);
    }

    onTrace?.('[analyze] normalization complete');
    return analysis;
  } catch (error: unknown) {
    // 예상치 못한 에러가 발생했을 때 친절하게 알려줍니다.
    const message = error instanceof Error ? error.message : String(error);
    onTrace?.(`[analyze] fatal error: ${message}`);
    console.error('AI Analysis Error:', message);
    return null;
  }
}

