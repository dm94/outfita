import type { AiOutfitSuggestion } from './types';
import { getActiveLanguage, t } from '../i18n';
import {
  type VisionSettings,
  type FetchLike,
  isVisionConfigured,
  resolveVisionConfig,
  stripMarkdownFences,
  extractJsonCandidate,
} from './visionClient';

export const AI_REC_TIMEOUT_MS = 30_000;

const AI_REC_TEMPERATURE = 0.4;

export const AI_REC_MAX_SUGGESTIONS = 3;

export function isAiRecommenderConfigured(settings: VisionSettings): boolean {
  return isVisionConfigured(settings);
}

export interface CompactGarment {
  readonly name: string;
  readonly category: string;
  readonly warmth: number;
}

export function serializeCompactGarments(garments: readonly CompactGarment[]): string {
  return JSON.stringify(
    garments.map((g) => ({ name: g.name, category: g.category, warmth: g.warmth })),
  );
}

export function buildAiRecPrompt(compactJson: string, temperatureC: number): string {
  return [
    `You are a stylist. Use the eligible items and temperature below to suggest outfits in ${
      getActiveLanguage() === 'es' ? 'Spanish' : 'English'
    }.`,
    `Current temperature: ${temperatureC.toFixed(1)} °C.`,
    `Eligible items (JSON): ${compactJson}`,
    'Return only valid JSON with this exact structure:',
    '{"suggestions":[{"title":"short outfit title","items":["exact item names"],"reason":"one or two sentences explaining the choice"}]}',
    'Rules:',
    '- Suggest up to three outfits, each using two to four items from the list. Use their exact names.',
    '- Vary the style and avoid repeating combinations.',
    '- Mention the temperature or occasion in your explanation.',
    '- Do not include any text outside the JSON.',
  ].join('\n');
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function parseAiSuggestions(content: string): readonly AiOutfitSuggestion[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonCandidate(stripMarkdownFences(content)));
  } catch {
    throw new Error(t('ai.error.badSuggestions'));
  }
  const root = isRecord(parsed) ? parsed : null;
  const list = root !== null && Array.isArray(root.suggestions) ? root.suggestions : null;
  if (list === null) {
    throw new Error(t('ai.error.missingSuggestions'));
  }

  const out: AiOutfitSuggestion[] = [];
  for (const raw of list) {
    if (!isRecord(raw)) continue;
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (title.length === 0) continue;
    const items = Array.isArray(raw.items)
      ? raw.items.filter(
          (x): x is string => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= 80,
        )
      : [];
    if (items.length === 0) continue;
    const reasonRaw = typeof raw.reason === 'string' ? raw.reason.trim() : '';
    const reason = reasonRaw.length > 280 ? `${reasonRaw.slice(0, 280)}…` : reasonRaw;
    out.push({ title, items, reason });
    if (out.length === AI_REC_MAX_SUGGESTIONS) break;
  }

  if (out.length === 0) {
    throw new Error(t('ai.error.noUsable'));
  }
  return out;
}

export async function fetchAiOutfitSuggestions(
  garments: readonly CompactGarment[],
  temperatureC: number,
  settings: VisionSettings,
  dependencies: {
    readonly fetchImpl?: FetchLike;
    readonly timeoutMs?: number;
  } = {},
): Promise<readonly AiOutfitSuggestion[]> {
  if (!isAiRecommenderConfigured(settings)) {
    throw new Error(t('ai.error.apiKey'));
  }
  if (garments.length === 0) {
    throw new Error(t('ai.error.noItems'));
  }

  const doFetch = dependencies.fetchImpl ?? fetch;
  const timeoutMs = dependencies.timeoutMs ?? AI_REC_TIMEOUT_MS;
  const { baseUrl, model } = resolveVisionConfig(settings);
  const url = `${baseUrl}/chat/completions`;
  const body = {
    model,
    temperature: AI_REC_TEMPERATURE,
    messages: [
      {
        role: 'user',
        content: buildAiRecPrompt(serializeCompactGarments(garments), temperatureC),
      },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await doFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.visionApiKey ?? ''}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new Error(t('ai.error.unreachable'));
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(t('ai.error.http', { status: response.status }));
  }

  let outer: unknown;
  try {
    outer = JSON.parse(await response.text());
  } catch {
    throw new Error(t('ai.error.invalidJson'));
  }
  if (
    !isRecord(outer) ||
    !Array.isArray(outer.choices) ||
    outer.choices.length === 0 ||
    !isRecord(outer.choices[0]) ||
    !isRecord((outer.choices[0] as Record<string, unknown>).message)
  ) {
    throw new Error(t('ai.error.format'));
  }
  const message = ((outer.choices[0] as Record<string, unknown>).message ?? {}) as Record<
    string,
    unknown
  >;
  const content = message.content;
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error(t('ai.error.noContent'));
  }

  return parseAiSuggestions(content);
}
