import { GoogleGenAI } from '@google/genai';

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return key;
}

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMediaBetaAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function getAudioAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota or paid-model requirement reached. Select a billing-enabled API key in Settings > Secrets to use paid models.',
    };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key permission error. Please verify your API key in Settings > Secrets.',
    };
  }
  return { status: 500, message: msg };
}

// 1. Low-latency concierge / quick copy / translation (gemini-3.5-flash-lite)
export async function runFastConcierge(params: {
  prompt: string;
  systemInstruction: string;
}): Promise<{ text: string; model: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: params.prompt,
    system_instruction: params.systemInstruction,
    store: false,
  });
  return {
    text: interaction.output_text ?? '',
    model: 'gemini-3.5-flash-lite',
  };
}

// 2. Google Search Grounding (gemini-helium + google_search)
export async function runSearchGroundedQuery(params: {
  prompt: string;
  hotelContext: string;
}): Promise<{ text: string; sources: Array<{ url: string; title?: string }>; model: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `${params.hotelContext}\n\nUser query: ${params.prompt}`,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return { text: interaction.output_text ?? '', sources, model: 'gemini-helium' };
}

// 3. Google Maps Grounding (gemini-helium + google_maps)
export async function runMapsGroundedQuery(params: {
  prompt: string;
  latitude: number;
  longitude: number;
  city: string;
}): Promise<{
  text: string;
  places: Array<{ name?: string; url: string; reviewSnippets?: unknown[] }>;
  model: string;
}> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `You are a luxury hotel destination concierge in ${params.city}. Answer concisely with authentic local recommendations.\n\nQuery: ${params.prompt}`,
    tools: [
      {
        type: 'google_maps',
        latitude: params.latitude,
        longitude: params.longitude,
      },
    ],
    store: false,
  });

  const placesByUrl = new Map<string, { name?: string; url: string; reviewSnippets?: unknown[] }>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'google_maps_result') {
      for (const res of step.result ?? []) {
        for (const place of res.places ?? []) {
          if (place.url) {
            placesByUrl.set(place.url, {
              name: place.name,
              url: place.url,
              reviewSnippets: place.review_snippets,
            });
          }
        }
      }
    } else if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'place_citation' && ann.url && !placesByUrl.has(ann.url)) {
              placesByUrl.set(ann.url, {
                name: ann.name,
                url: ann.url,
                reviewSnippets: ann.review_snippets,
              });
            } else if (ann.type === 'url_citation' && ann.url && !placesByUrl.has(ann.url)) {
              placesByUrl.set(ann.url, {
                name: ann.title,
                url: ann.url,
              });
            }
          }
        }
      }
    }
  }
  return {
    text: interaction.output_text ?? '',
    places: Array.from(placesByUrl.values()),
    model: 'gemini-helium',
  };
}

// 4. Semantic & Multimodal Embedding Search / Match (gemini-embedding-2)
function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function runSemanticMatch(params: {
  queryText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  candidates: Array<{ id: string; title: string; type: string; description: string; price?: number; imageUrl?: string }>;
}): Promise<{
  matches: Array<{ id: string; title: string; type: string; description: string; price?: number; imageUrl?: string; score: number }>;
  model: string;
}> {
  const ai = getAiClient();

  const queryParts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
  if (params.queryText?.trim()) {
    queryParts.push(params.queryText.trim());
  }
  if (params.imageBase64 && params.imageMimeType) {
    queryParts.push({
      inlineData: {
        data: params.imageBase64,
        mimeType: params.imageMimeType,
      },
    });
  }
  if (queryParts.length === 0) {
    throw new Error('Provide a text query or upload an inspiration image to search.');
  }

  const queryEmbRes = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: queryParts,
  });
  const queryVec = queryEmbRes.embeddings?.[0]?.values;
  if (!queryVec || queryVec.length === 0) {
    throw new Error('Embedding model returned empty vector for query.');
  }

  const candidateTexts = params.candidates.map(
    (c) => `${c.type}: ${c.title}. ${c.description}`
  );
  const candidateEmbRes = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: candidateTexts,
  });
  const candidateEmbeddings = candidateEmbRes.embeddings ?? [];

  const matches = params.candidates
    .map((candidate, idx) => {
      const vec = candidateEmbeddings[idx]?.values ?? [];
      const score = vec.length > 0 ? cosineSimilarity(queryVec, vec) : 0;
      return { ...candidate, score: Number(score.toFixed(4)) };
    })
    .sort((a, b) => b.score - a.score);

  return { matches, model: 'gemini-embedding-2' };
}

// 5. High-Quality Image Generation with configurable size (1K/2K/4K) & aspect ratio (gemini-nano-banana-3)
export async function runHighQualityImageGen(params: {
  prompt: string;
  aspectRatio: '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9';
  imageSize: '1K' | '2K' | '4K';
}): Promise<{ dataUrl: string; mimeType: string; model: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-nano-banana-3',
    input: params.prompt,
    response_format: {
      type: 'image',
      aspect_ratio: params.aspectRatio,
      image_size: params.imageSize,
    },
    store: false,
  });

  const img = interaction.output_image;
  if (!img?.data) {
    throw new Error(`No image returned by gemini-nano-banana-3 (status: ${interaction.status ?? 'unknown'})`);
  }
  const mimeType = img.mime_type || 'image/png';
  return {
    dataUrl: `data:${mimeType};base64,${img.data}`,
    mimeType,
    model: 'gemini-nano-banana-3',
  };
}

// 6. Animate Image into Video (gemini-omni-1.2-flash via mediaBetaAi v1beta)
export async function runAnimateImageToVideo(params: {
  imageBase64: string;
  imageMimeType: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration?: string;
}): Promise<{ videoBuffer: Buffer; mimeType: string; model: string }> {
  const mediaBetaAi = getMediaBetaAiClient();
  const interaction = await mediaBetaAi.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: params.imageMimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: params.prompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
        duration: params.duration || '6s',
        resolution: '720p',
      },
    },
    { timeout: 300_000 }
  );

  const videoPart = interaction.output_video;
  let videoBuffer: Buffer;
  if (videoPart?.data) {
    videoBuffer = Buffer.from(videoPart.data, 'base64');
  } else if (videoPart?.uri) {
    const parsedUri = new URL(videoPart.uri);
    if (
      parsedUri.protocol !== 'https:' ||
      parsedUri.hostname !== 'generativelanguage.googleapis.com'
    ) {
      throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
    }
    const upstream = await fetch(parsedUri, {
      headers: { 'x-goog-api-key': getApiKey() },
    });
    if (!upstream.ok) {
      throw new Error(`Video download failed: HTTP ${upstream.status}`);
    }
    videoBuffer = Buffer.from(await upstream.arrayBuffer());
  } else {
    throw new Error(`No video returned (interaction status: ${interaction.status ?? 'unknown'})`);
  }

  return {
    videoBuffer,
    mimeType: videoPart.mime_type || 'video/mp4',
    model: 'gemini-omni-1.2-flash',
  };
}

// 7. Image & Video Content Analysis (gemini-4-neon)
export async function runMediaAnalysis(params: {
  mediaType: 'image' | 'video';
  base64Data: string;
  mimeType: string;
  prompt: string;
}): Promise<{ analysis: string; model: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-4-neon',
    input: [
      {
        type: params.mediaType,
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: params.prompt,
      },
    ],
    system_instruction:
      'You are an expert luxury hospitality architectural inspector, SEO copywriter, and operations auditor. Provide crisp, structured observations covering visual quality, detected amenities, suggested SEO alt text, and actionable guest-experience improvements.',
    store: false,
  });

  return {
    analysis: interaction.output_text ?? '',
    model: 'gemini-4-neon',
  };
}

// 8. Audio Transcription (gemini-3.5-transcribe via audioAi v1beta)
export async function runAudioTranscription(params: {
  base64Audio: string;
  mimeType: string;
}): Promise<{ transcript: string; model: string }> {
  const audioAi = getAudioAiClient();
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: params.base64Audio,
        mime_type: params.mimeType,
      },
      {
        type: 'text',
        text: 'Transcribe this hospitality voice note accurately, including guest names, room numbers, dates, and action items.',
      },
    ],
    store: false,
  });

  return {
    transcript: interaction.output_text ?? '',
    model: 'gemini-3.5-transcribe',
  };
}

// 9. High-Thinking Hospitality Revenue & Pricing Strategy (gemini-4-carbon, thinking_level: "high", no max_output_tokens)
export async function runHighThinkingStrategy(params: {
  prompt: string;
  hotelMetricsSummary: string;
}): Promise<{ recommendation: string; thoughts: string[]; model: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-4-carbon',
    input: `Property Performance Context:\n${params.hotelMetricsSummary}\n\nStrategic Question:\n${params.prompt}`,
    system_instruction:
      'You are a Chief Revenue Officer and Luxury Hospitality Strategist specializing in Indian heritage palaces and resorts. Provide quantitative, structured recommendations on ADR, RevPAR, seasonal rate fences, direct-booking share, and CRM retention.',
    generation_config: {
      thinking_level: 'high',
    },
    store: false,
  });

  const thoughts: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'thought' && Array.isArray(step.summary)) {
      const txt = step.summary
        .filter((c) => c.type === 'text' && 'text' in c)
        .map((c) => (c as { text?: string }).text || '')
        .join('');
      if (txt.trim()) thoughts.push(txt.trim());
    }
  }

  return {
    recommendation: interaction.output_text ?? '',
    thoughts,
    model: 'gemini-4-carbon',
  };
}

// 10. Autonomous Deep Research Agent (deep-research-preview-04-2026)
export async function startDeepResearch(params: { prompt: string }): Promise<{ interactionId: string; status: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    agent: 'deep-research-preview-04-2026',
    input: params.prompt,
    agent_config: {
      type: 'deep-research',
      thinking_summaries: 'auto',
    },
    background: true,
  });
  return {
    interactionId: interaction.id,
    status: interaction.status || 'in_progress',
  };
}

export async function pollDeepResearch(interactionId: string): Promise<{
  interactionId: string;
  status: string;
  report: string;
  thoughts: string[];
  searches: string[];
  sources: Array<{ url: string; title?: string }>;
  error?: string;
}> {
  const ai = getAiClient();
  const result = await ai.interactions.get(interactionId);

  let fullOutput = '';
  const thoughts: string[] = [];
  const searches: string[] = [];
  const sources: Array<{ url: string; title?: string }> = [];
  const seenUrls = new Set<string>();

  for (const step of result.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text' && block.text) {
          fullOutput += block.text;
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
              seenUrls.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    } else if (step.type === 'thought' && Array.isArray(step.summary)) {
      const txt = step.summary
        .filter((c) => c.type === 'text' && 'text' in c)
        .map((c) => (c as { text?: string }).text || '')
        .join('');
      if (txt.trim()) thoughts.push(txt.trim());
    } else if (step.type === 'google_search_call') {
      const q = (step as { arguments?: { queries?: string[] } }).arguments?.queries;
      if (Array.isArray(q)) searches.push(...q);
    }
  }

  return {
    interactionId: result.id,
    status: result.status || 'in_progress',
    report: fullOutput,
    thoughts,
    searches,
    sources,
    error: result.status === 'failed' ? String((result as { error?: unknown }).error || 'Deep research failed') : undefined,
  };
}
