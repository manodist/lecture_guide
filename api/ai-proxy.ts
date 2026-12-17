import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const MODEL_FALLBACK_CHAIN = [
  "gemini-3.1-flash-lite-preview",  // 500 RPD (가장 넉넉)
  "gemini-3.1-flash-lite",          // 500 RPD (가장 넉넉)
  "gemini-3-flash",          // 20 RPD
  "gemini-2.5-flash",                // 20 RPD
  'gemini-2.5-flash-lite',

];

const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};

const getGeminiKeyChain = (): string[] => {
  const keys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_SECONDARY,
    process.env.GEMINI_API_KEY_TERTIARY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.VITE_GEMINI_API_KEY_SECONDARY,
    process.env.VITE_GEMINI_API_KEY_TERTIARY,
  ]
    .map((k) => (typeof k === 'string' ? k.trim() : ''))
    .filter((k) => k.length > 0);

  return Array.from(new Set(keys));
};

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { status: 405 });
  }

  try {
    const bodyData = await req.json();
    const action = bodyData?.action;

    if (action === 'generate') {
      const partsInput = Array.isArray(bodyData?.parts) ? bodyData.parts : [];
      const keyChain = getGeminiKeyChain();
      const attemptErrors: string[] = [];

      if (keyChain.length === 0) {
        return new Response(JSON.stringify({ error: 'No Gemini API keys found' }), { status: 500 });
      }

      const formattedParts = partsInput
        .map((p: unknown) => {
          if (typeof p === 'string') return { text: p };
          if (p && typeof p === 'object' && 'text' in p) return { text: (p as { text: string }).text };
          if (p && typeof p === 'object' && 'inlineData' in p) return p;
          return { text: '' };
        })
        .filter((p: unknown): p is { text: string } | { inlineData: { mimeType: string; data: string } } => {
          if (p && typeof p === 'object') {
            const part = p as { text?: string; inlineData?: { mimeType: string; data: string } };
            return typeof part.text === 'string' || (part.inlineData !== undefined && typeof part.inlineData.mimeType === 'string' && typeof part.inlineData.data === 'string');
          }
          return false;
        });

      for (const key of keyChain) {
        const genAI = new GoogleGenerativeAI(key);

        for (const modelName of MODEL_FALLBACK_CHAIN) {
          try {
            console.log(`[Proxy] Attempting model: ${modelName}`);

            const model = genAI.getGenerativeModel({
              model: modelName,
              safetySettings: SAFETY_SETTINGS,
            });

            const result = await model.generateContentStream(formattedParts);
            const encoder = new TextEncoder();

            const stream = new ReadableStream({
              async start(controller) {
                try {
                  for await (const chunk of result.stream) {
                    const text = chunk.text();
                    if (text) {
                      controller.enqueue(encoder.encode(`0:${JSON.stringify(text)}\n`));
                    }
                  }
                } catch (e: unknown) {
                  const msg = getErrorMessage(e);
                  controller.enqueue(encoder.encode(`e:${JSON.stringify(msg)}\n`));
                } finally {
                  controller.close();
                }
              },
            });

            return new Response(stream, {
              headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'x-vercel-ai-model': modelName,
              },
            });
          } catch (error: unknown) {
            const msg = getErrorMessage(error);
            attemptErrors.push(`[${modelName}] ${msg}`);
            console.warn(`[Proxy] ${modelName} failed:`, msg);
          }
        }
      }

      return new Response(
        JSON.stringify({
          error: 'All native model attempts failed',
          details: attemptErrors.slice(0, 6),
        }),
        { status: 500 }
      );
    }

    if (action === 'search') {
      const query = bodyData?.query;
      if (typeof query !== 'string' || query.trim().length === 0) {
        return new Response(JSON.stringify({ error: 'Missing or invalid query for search action' }), { status: 400 });
      }

      const keyChain = getGeminiKeyChain();
      if (keyChain.length === 0) {
        return new Response(JSON.stringify({ error: 'No Gemini API keys found' }), { status: 500 });
      }

      const attemptErrors: string[] = [];

      for (const key of keyChain) {
        const genAI = new GoogleGenerativeAI(key);
        for (const modelName of MODEL_FALLBACK_CHAIN) {
          try {
            const model = genAI.getGenerativeModel({
              model: modelName,
              safetySettings: SAFETY_SETTINGS,
            });

            const result = await model.generateContent(query);
            const responseText = result.response.text();
            const parsedResources = JSON.parse(responseText);

            if (Array.isArray(parsedResources)) {
              return new Response(JSON.stringify({ resources: parsedResources }), {
                headers: {
                  'Content-Type': 'application/json',
                  'x-vercel-ai-model': modelName,
                },
              });
            }
          } catch (error: unknown) {
            attemptErrors.push(`[${modelName}] ${getErrorMessage(error)}`);
          }
        }
      }

      return new Response(
        JSON.stringify({
          error: 'All native model attempts failed',
          details: attemptErrors.slice(0, 6),
        }),
        { status: 500 }
      );
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400 });
  } catch (globalError: unknown) {
    return new Response(JSON.stringify({ error: getErrorMessage(globalError) }), { status: 500 });
  }
}
