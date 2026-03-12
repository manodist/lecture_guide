import { useState, useEffect } from 'react';
import type { ReferencePair } from '../types';

export const useReference = () => {
    const [references, setReferences] = useState<ReferencePair[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadReferences = async () => {
            try {
                // src/reference 폴더 내의 모든 .json 파일을 로드
                // eager: true로 설정하면 빌드 시점에 내용을 포함하지만,
                // 여기서는 동적 로딩을 위해 기본값(false) 유지 또는 상황에 따라 조정
                const modules = import.meta.glob('/src/reference/*.json');
                const loadedRefs: ReferencePair[] = [];

                for (const path in modules) {
                    try {
                        const mod = await modules[path]();
                        // JSON 모듈의 default export 또는 모듈 자체를 데이터로 취급
                        const data = (mod as { default?: ReferencePair }).default || (mod as ReferencePair);

                        // 데이터 유효성 검사 (최소한의 필드 확인)
                        if (data.sourceText && data.analysis) {
                            loadedRefs.push({
                                ...data,
                                id: data.id || path.split('/').pop()?.replace('.json', '') || path, // ID가 없으면 파일명 사용
                                name: data.name || path.split('/').pop()?.replace('.json', '') || 'No Name',
                            });
                        } else {
                            console.warn(`[useReference] Invalid reference format: ${path}`, data);
                        }
                    } catch (e) {
                        console.error(`[useReference] Failed to load reference from ${path}`, e);
                    }
                }

                console.log(`[useReference] Loaded ${loadedRefs.length} references`, loadedRefs);
                setReferences(loadedRefs);
            } catch (err) {
                console.error('[useReference] Global load error:', err);
            } finally {
                setLoading(false);
            }
        };

        loadReferences();
    }, []);

    return { references, loading };
};
