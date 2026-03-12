
import {createRequire as ___nfyCreateRequire} from "module";
import {fileURLToPath as ___nfyFileURLToPath} from "url";
import {dirname as ___nfyPathDirname} from "path";
let __filename=___nfyFileURLToPath(import.meta.url);
let __dirname=___nfyPathDirname(___nfyFileURLToPath(import.meta.url));
let require=___nfyCreateRequire(import.meta.url);


// netlify/functions/ai-proxy.ts
import { streamText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
var MODEL_FALLBACK_CHAIN = [
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-pro",
  "gemini-1.5-flash"
];
var GROQ_MODEL_FALLBACK_CHAIN = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant"
];
var getGeminiKeyChain = () => {
  const keys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_SECONDARY,
    process.env.GEMINI_API_KEY_TERTIARY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.VITE_GEMINI_API_KEY_SECONDARY,
    process.env.VITE_GEMINI_API_KEY_TERTIARY
  ].map((k) => typeof k === "string" ? k.trim() : "").filter((k) => k.length > 0);
  return Array.from(new Set(keys));
};
var getGroqKey = () => {
  const key = process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || "";
  return key.trim() || null;
};
var ai_proxy_default = async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }
  let bodyData;
  try {
    bodyData = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }
  const action = bodyData?.action;
  if (action === "generate") {
    const parts = Array.isArray(bodyData?.parts) ? bodyData.parts : [];
    const messages = [
      {
        role: "user",
        content: parts.map((p) => {
          if (typeof p === "string") return { type: "text", text: p };
          if (p && typeof p === "object" && "text" in p && typeof p.text === "string") {
            return { type: "text", text: p.text };
          }
          if (p && typeof p === "object" && "inlineData" in p) {
            const id = p.inlineData;
            return {
              type: "image",
              image: Buffer.from(id.data, "base64"),
              mimeType: id.mimeType
            };
          }
          return { type: "text", text: "" };
        })
      }
    ];
    console.log(
      "[Proxy:Streaming] Messages structure summary:",
      messages.map((m) => ({
        role: m.role,
        parts: m.content.map((c) => c.type === "text" ? "text" : `image(${c.mimeType})`)
      }))
    );
    const keyChain = getGeminiKeyChain();
    const groqKey = getGroqKey();
    const geminiErrors = [];
    for (const key of keyChain) {
      const googleProvider = createGoogleGenerativeAI({ apiKey: key });
      for (const model of MODEL_FALLBACK_CHAIN) {
        try {
          console.log(`[Proxy:Streaming] Attempting Gemini: ${model}`);
          const result = await streamText({
            model: googleProvider(model),
            messages
          });
          return result.toTextStreamResponse({
            headers: {
              "x-vercel-ai-model": model
            }
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.warn(`[Gemini:${model}] Failed:`, message);
          geminiErrors.push(`${model}: ${message}`);
        }
      }
    }
    if (groqKey) {
      const groq = createOpenAI({
        baseURL: "https://api.groq.com/openai/v1",
        apiKey: groqKey
      });
      for (const model of GROQ_MODEL_FALLBACK_CHAIN) {
        try {
          console.log(`[Proxy:Streaming] Attempting Groq: ${model}`);
          const result = await streamText({
            model: groq(model),
            messages
          });
          return result.toTextStreamResponse({
            headers: {
              "x-vercel-ai-model": model
            }
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.warn(`[Groq:${model}] Failed:`, message);
        }
      }
    }
    console.error("[Proxy:Streaming] All models failed.", geminiErrors);
    return new Response(
      JSON.stringify({
        error: "All AI models failed to respond",
        details: geminiErrors.slice(-3)
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  if (action === "search") {
    return new Response(JSON.stringify({ resources: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }
  return new Response(JSON.stringify({ error: "Invalid action" }), {
    status: 400,
    headers: { "Content-Type": "application/json" }
  });
};
export {
  ai_proxy_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsibmV0bGlmeS9mdW5jdGlvbnMvYWktcHJveHkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIGFpLXByb3h5LnRzIC0gVW5pdmVyc2FsIEhhbmRsZXIgZm9yIE5ldGxpZnkgYW5kIFZlcmNlbCAoU3RyZWFtaW5nIFZlcnNpb24pXG5pbXBvcnQgeyBzdHJlYW1UZXh0IH0gZnJvbSAnYWknO1xuaW1wb3J0IHsgY3JlYXRlR29vZ2xlR2VuZXJhdGl2ZUFJIH0gZnJvbSAnQGFpLXNkay9nb29nbGUnO1xuaW1wb3J0IHsgY3JlYXRlT3BlbkFJIH0gZnJvbSAnQGFpLXNkay9vcGVuYWknO1xuXG5jb25zdCBNT0RFTF9GQUxMQkFDS19DSEFJTiA9IFtcbiAgJ2dlbWluaS0yLjAtZmxhc2gnLFxuICAnZ2VtaW5pLTIuMC1mbGFzaC1saXRlJyxcbiAgJ2dlbWluaS0xLjUtcHJvJyxcbiAgJ2dlbWluaS0xLjUtZmxhc2gnLFxuXTtcblxuY29uc3QgR1JPUV9NT0RFTF9GQUxMQkFDS19DSEFJTiA9IFtcbiAgJ2xsYW1hLTMuMy03MGItdmVyc2F0aWxlJyxcbiAgJ2xsYW1hLTMuMS04Yi1pbnN0YW50Jyxcbl07XG5cbmNvbnN0IGdldEdlbWluaUtleUNoYWluID0gKCk6IHN0cmluZ1tdID0+IHtcbiAgY29uc3Qga2V5cyA9IFtcbiAgICBwcm9jZXNzLmVudi5HRU1JTklfQVBJX0tFWSxcbiAgICBwcm9jZXNzLmVudi5HRU1JTklfQVBJX0tFWV9TRUNPTkRBUlksXG4gICAgcHJvY2Vzcy5lbnYuR0VNSU5JX0FQSV9LRVlfVEVSVElBUlksXG4gICAgcHJvY2Vzcy5lbnYuVklURV9HRU1JTklfQVBJX0tFWSxcbiAgICBwcm9jZXNzLmVudi5WSVRFX0dFTUlOSV9BUElfS0VZX1NFQ09OREFSWSxcbiAgICBwcm9jZXNzLmVudi5WSVRFX0dFTUlOSV9BUElfS0VZX1RFUlRJQVJZLFxuICBdXG4gICAgLm1hcCgoaykgPT4gKHR5cGVvZiBrID09PSAnc3RyaW5nJyA/IGsudHJpbSgpIDogJycpKVxuICAgIC5maWx0ZXIoKGspID0+IGsubGVuZ3RoID4gMCk7XG5cbiAgcmV0dXJuIEFycmF5LmZyb20obmV3IFNldChrZXlzKSk7XG59O1xuXG5jb25zdCBnZXRHcm9xS2V5ID0gKCk6IHN0cmluZyB8IG51bGwgPT4ge1xuICBjb25zdCBrZXkgPSBwcm9jZXNzLmVudi5HUk9RX0FQSV9LRVkgfHwgcHJvY2Vzcy5lbnYuVklURV9HUk9RX0FQSV9LRVkgfHwgJyc7XG4gIHJldHVybiBrZXkudHJpbSgpIHx8IG51bGw7XG59O1xuXG4vLyBJbnRlcmZhY2UgZXh0ZW5zaW9uIGZvciBOZXRsaWZ5IEZ1bmN0aW9uIFJlc3BvbnNlcyAoU3RyZWFtaW5nKVxuZXhwb3J0IGRlZmF1bHQgYXN5bmMgKHJlcTogUmVxdWVzdCkgPT4ge1xuICBpZiAocmVxLm1ldGhvZCAhPT0gJ1BPU1QnKSB7XG4gICAgcmV0dXJuIG5ldyBSZXNwb25zZShKU09OLnN0cmluZ2lmeSh7IGVycm9yOiAnTWV0aG9kIE5vdCBBbGxvd2VkJyB9KSwge1xuICAgICAgc3RhdHVzOiA0MDUsXG4gICAgICBoZWFkZXJzOiB7ICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicgfSxcbiAgICB9KTtcbiAgfVxuXG4gIGxldCBib2R5RGF0YTogeyBhY3Rpb24/OiBzdHJpbmc7IHBhcnRzPzogYW55W10gfTtcbiAgdHJ5IHtcbiAgICBib2R5RGF0YSA9IGF3YWl0IHJlcS5qc29uKCk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBuZXcgUmVzcG9uc2UoSlNPTi5zdHJpbmdpZnkoeyBlcnJvcjogJ0ludmFsaWQgSlNPTiBib2R5JyB9KSwge1xuICAgICAgc3RhdHVzOiA0MDAsXG4gICAgICBoZWFkZXJzOiB7ICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicgfSxcbiAgICB9KTtcbiAgfVxuXG4gIGNvbnN0IGFjdGlvbiA9IGJvZHlEYXRhPy5hY3Rpb247XG5cbiAgaWYgKGFjdGlvbiA9PT0gJ2dlbmVyYXRlJykge1xuICAgIGNvbnN0IHBhcnRzID0gQXJyYXkuaXNBcnJheShib2R5RGF0YT8ucGFydHMpID8gYm9keURhdGEucGFydHMgOiBbXTtcblxuICAgIC8vIENvbnZlcnQgcGFydHMgdG8gbWVzc2FnZXMgZm9yIG11bHRpbW9kYWwgc3VwcG9ydFxuICAgIGNvbnN0IG1lc3NhZ2VzOiB7IHJvbGU6IHN0cmluZzsgY29udGVudDogYW55W10gfVtdID0gW1xuICAgICAge1xuICAgICAgICByb2xlOiAndXNlcicsXG4gICAgICAgIGNvbnRlbnQ6IHBhcnRzLm1hcCgocDogeyB0ZXh0Pzogc3RyaW5nOyBpbmxpbmVEYXRhPzogeyBtaW1lVHlwZTogc3RyaW5nOyBkYXRhOiBzdHJpbmcgfSB9IHwgc3RyaW5nKSA9PiB7XG4gICAgICAgICAgaWYgKHR5cGVvZiBwID09PSAnc3RyaW5nJykgcmV0dXJuIHsgdHlwZTogJ3RleHQnLCB0ZXh0OiBwIH07XG4gICAgICAgICAgaWYgKHAgJiYgdHlwZW9mIHAgPT09ICdvYmplY3QnICYmICd0ZXh0JyBpbiBwICYmIHR5cGVvZiBwLnRleHQgPT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICByZXR1cm4geyB0eXBlOiAndGV4dCcsIHRleHQ6IHAudGV4dCB9O1xuICAgICAgICAgIH1cbiAgICAgICAgICBpZiAocCAmJiB0eXBlb2YgcCA9PT0gJ29iamVjdCcgJiYgJ2lubGluZURhdGEnIGluIHApIHtcbiAgICAgICAgICAgIGNvbnN0IGlkID0gcC5pbmxpbmVEYXRhIGFzIHsgbWltZVR5cGU6IHN0cmluZywgZGF0YTogc3RyaW5nIH07XG4gICAgICAgICAgICAvLyBVc2UgQnVmZmVyIGZvciBiaW5hcnkgZGF0YSBhcyByZWNvbW1lbmRlZCBieSBWZXJjZWwgQUkgU0RLXG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICB0eXBlOiAnaW1hZ2UnLFxuICAgICAgICAgICAgICBpbWFnZTogQnVmZmVyLmZyb20oaWQuZGF0YSwgJ2Jhc2U2NCcpLFxuICAgICAgICAgICAgICBtaW1lVHlwZTogaWQubWltZVR5cGVcbiAgICAgICAgICAgIH07XG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiB7IHR5cGU6ICd0ZXh0JywgdGV4dDogJycgfTtcbiAgICAgICAgfSlcbiAgICAgIH1cbiAgICBdO1xuXG4gICAgY29uc29sZS5sb2coJ1tQcm94eTpTdHJlYW1pbmddIE1lc3NhZ2VzIHN0cnVjdHVyZSBzdW1tYXJ5OicsXG4gICAgICBtZXNzYWdlcy5tYXAobSA9PiAoe1xuICAgICAgICByb2xlOiBtLnJvbGUsXG4gICAgICAgIHBhcnRzOiBtLmNvbnRlbnQubWFwKGMgPT4gYy50eXBlID09PSAndGV4dCcgPyAndGV4dCcgOiBgaW1hZ2UoJHtjLm1pbWVUeXBlfSlgKVxuICAgICAgfSkpXG4gICAgKTtcblxuICAgIGNvbnN0IGtleUNoYWluID0gZ2V0R2VtaW5pS2V5Q2hhaW4oKTtcblxuICAgIGNvbnN0IGdyb3FLZXkgPSBnZXRHcm9xS2V5KCk7XG4gICAgY29uc3QgZ2VtaW5pRXJyb3JzOiBzdHJpbmdbXSA9IFtdO1xuXG4gICAgLy8gMS4gVHJ5IEdlbWluaSBtb2RlbHNcbiAgICBmb3IgKGNvbnN0IGtleSBvZiBrZXlDaGFpbikge1xuICAgICAgY29uc3QgZ29vZ2xlUHJvdmlkZXIgPSBjcmVhdGVHb29nbGVHZW5lcmF0aXZlQUkoeyBhcGlLZXk6IGtleSB9KTtcbiAgICAgIGZvciAoY29uc3QgbW9kZWwgb2YgTU9ERUxfRkFMTEJBQ0tfQ0hBSU4pIHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBjb25zb2xlLmxvZyhgW1Byb3h5OlN0cmVhbWluZ10gQXR0ZW1wdGluZyBHZW1pbmk6ICR7bW9kZWx9YCk7XG4gICAgICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgc3RyZWFtVGV4dCh7XG4gICAgICAgICAgICBtb2RlbDogZ29vZ2xlUHJvdmlkZXIobW9kZWwpLFxuICAgICAgICAgICAgbWVzc2FnZXM6IG1lc3NhZ2VzIGFzIGFueSxcbiAgICAgICAgICB9KTtcblxuICAgICAgICAgIHJldHVybiByZXN1bHQudG9UZXh0U3RyZWFtUmVzcG9uc2Uoe1xuICAgICAgICAgICAgaGVhZGVyczoge1xuICAgICAgICAgICAgICAneC12ZXJjZWwtYWktbW9kZWwnOiBtb2RlbCxcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgfSk7XG4gICAgICAgIH0gY2F0Y2ggKGVycm9yOiB1bmtub3duKSB7XG4gICAgICAgICAgY29uc3QgbWVzc2FnZSA9IGVycm9yIGluc3RhbmNlb2YgRXJyb3IgPyBlcnJvci5tZXNzYWdlIDogU3RyaW5nKGVycm9yKTtcbiAgICAgICAgICBjb25zb2xlLndhcm4oYFtHZW1pbmk6JHttb2RlbH1dIEZhaWxlZDpgLCBtZXNzYWdlKTtcbiAgICAgICAgICBnZW1pbmlFcnJvcnMucHVzaChgJHttb2RlbH06ICR7bWVzc2FnZX1gKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIFRyeSBHcm9xIG1vZGVscyBpZiBHZW1pbmkgZmFpbHNcbiAgICBpZiAoZ3JvcUtleSkge1xuICAgICAgY29uc3QgZ3JvcSA9IGNyZWF0ZU9wZW5BSSh7XG4gICAgICAgIGJhc2VVUkw6ICdodHRwczovL2FwaS5ncm9xLmNvbS9vcGVuYWkvdjEnLFxuICAgICAgICBhcGlLZXk6IGdyb3FLZXksXG4gICAgICB9KTtcblxuICAgICAgZm9yIChjb25zdCBtb2RlbCBvZiBHUk9RX01PREVMX0ZBTExCQUNLX0NIQUlOKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgY29uc29sZS5sb2coYFtQcm94eTpTdHJlYW1pbmddIEF0dGVtcHRpbmcgR3JvcTogJHttb2RlbH1gKTtcbiAgICAgICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBzdHJlYW1UZXh0KHtcbiAgICAgICAgICAgIG1vZGVsOiBncm9xKG1vZGVsKSxcbiAgICAgICAgICAgIG1lc3NhZ2VzOiBtZXNzYWdlcyBhcyBhbnksXG4gICAgICAgICAgfSk7XG5cbiAgICAgICAgICByZXR1cm4gcmVzdWx0LnRvVGV4dFN0cmVhbVJlc3BvbnNlKHtcbiAgICAgICAgICAgIGhlYWRlcnM6IHtcbiAgICAgICAgICAgICAgJ3gtdmVyY2VsLWFpLW1vZGVsJzogbW9kZWwsXG4gICAgICAgICAgICB9LFxuICAgICAgICAgIH0pO1xuICAgICAgICB9IGNhdGNoIChlcnJvcjogdW5rbm93bikge1xuICAgICAgICAgIGNvbnN0IG1lc3NhZ2UgPSBlcnJvciBpbnN0YW5jZW9mIEVycm9yID8gZXJyb3IubWVzc2FnZSA6IFN0cmluZyhlcnJvcik7XG4gICAgICAgICAgY29uc29sZS53YXJuKGBbR3JvcToke21vZGVsfV0gRmFpbGVkOmAsIG1lc3NhZ2UpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc29sZS5lcnJvcignW1Byb3h5OlN0cmVhbWluZ10gQWxsIG1vZGVscyBmYWlsZWQuJywgZ2VtaW5pRXJyb3JzKTtcbiAgICByZXR1cm4gbmV3IFJlc3BvbnNlKFxuICAgICAgSlNPTi5zdHJpbmdpZnkoe1xuICAgICAgICBlcnJvcjogJ0FsbCBBSSBtb2RlbHMgZmFpbGVkIHRvIHJlc3BvbmQnLFxuICAgICAgICBkZXRhaWxzOiBnZW1pbmlFcnJvcnMuc2xpY2UoLTMpLFxuICAgICAgfSksXG4gICAgICB7XG4gICAgICAgIHN0YXR1czogNTAwLFxuICAgICAgICBoZWFkZXJzOiB7ICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicgfSxcbiAgICAgIH1cbiAgICApO1xuICB9XG5cbiAgaWYgKGFjdGlvbiA9PT0gJ3NlYXJjaCcpIHtcbiAgICByZXR1cm4gbmV3IFJlc3BvbnNlKEpTT04uc3RyaW5naWZ5KHsgcmVzb3VyY2VzOiBbXSB9KSwge1xuICAgICAgc3RhdHVzOiAyMDAsXG4gICAgICBoZWFkZXJzOiB7ICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHJldHVybiBuZXcgUmVzcG9uc2UoSlNPTi5zdHJpbmdpZnkoeyBlcnJvcjogJ0ludmFsaWQgYWN0aW9uJyB9KSwge1xuICAgIHN0YXR1czogNDAwLFxuICAgIGhlYWRlcnM6IHsgJ0NvbnRlbnQtVHlwZSc6ICdhcHBsaWNhdGlvbi9qc29uJyB9LFxuICB9KTtcbn07XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7O0FBQ0EsU0FBUyxrQkFBa0I7QUFDM0IsU0FBUyxnQ0FBZ0M7QUFDekMsU0FBUyxvQkFBb0I7QUFFN0IsSUFBTSx1QkFBdUI7QUFBQSxFQUMzQjtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUNGO0FBRUEsSUFBTSw0QkFBNEI7QUFBQSxFQUNoQztBQUFBLEVBQ0E7QUFDRjtBQUVBLElBQU0sb0JBQW9CLE1BQWdCO0FBQ3hDLFFBQU0sT0FBTztBQUFBLElBQ1gsUUFBUSxJQUFJO0FBQUEsSUFDWixRQUFRLElBQUk7QUFBQSxJQUNaLFFBQVEsSUFBSTtBQUFBLElBQ1osUUFBUSxJQUFJO0FBQUEsSUFDWixRQUFRLElBQUk7QUFBQSxJQUNaLFFBQVEsSUFBSTtBQUFBLEVBQ2QsRUFDRyxJQUFJLENBQUMsTUFBTyxPQUFPLE1BQU0sV0FBVyxFQUFFLEtBQUssSUFBSSxFQUFHLEVBQ2xELE9BQU8sQ0FBQyxNQUFNLEVBQUUsU0FBUyxDQUFDO0FBRTdCLFNBQU8sTUFBTSxLQUFLLElBQUksSUFBSSxJQUFJLENBQUM7QUFDakM7QUFFQSxJQUFNLGFBQWEsTUFBcUI7QUFDdEMsUUFBTSxNQUFNLFFBQVEsSUFBSSxnQkFBZ0IsUUFBUSxJQUFJLHFCQUFxQjtBQUN6RSxTQUFPLElBQUksS0FBSyxLQUFLO0FBQ3ZCO0FBR0EsSUFBTyxtQkFBUSxPQUFPLFFBQWlCO0FBQ3JDLE1BQUksSUFBSSxXQUFXLFFBQVE7QUFDekIsV0FBTyxJQUFJLFNBQVMsS0FBSyxVQUFVLEVBQUUsT0FBTyxxQkFBcUIsQ0FBQyxHQUFHO0FBQUEsTUFDbkUsUUFBUTtBQUFBLE1BQ1IsU0FBUyxFQUFFLGdCQUFnQixtQkFBbUI7QUFBQSxJQUNoRCxDQUFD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
