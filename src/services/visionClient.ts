import { isTrustedTransport, visionEndpoint } from '../domain/settingsForm';
import {
  DEFAULT_VISION_MODEL,
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
  type AppSettings,
  type GarmentCategory,
  type GarmentColor,
  type GarmentWarmth,
} from '../domain';
import type { VisionSuggestion } from './types';
import { getActiveLanguage, t } from '../i18n';

export const VISION_TIMEOUT_MS = 30_000;

/** Temperature 0: prefer predictable JSON. */
const VISION_TEMPERATURE = 0;

export type FetchLike = (
  input: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export type VisionSettings = Pick<AppSettings, 'visionBaseUrl' | 'visionModel' | 'visionApiKey'>;

export function isVisionConfigured(settings: VisionSettings): boolean {
  return typeof settings.visionApiKey === 'string' && settings.visionApiKey.trim().length > 0;
}

export function resolveVisionConfig(settings: VisionSettings): {
  readonly baseUrl: string;
  readonly model: string;
} {
  if (!isTrustedTransport(settings.visionBaseUrl)) throw new Error(t('validation.secureProvider'));
  const baseUrl = visionEndpoint(settings.visionBaseUrl);
  const model = settings.visionModel.trim() || DEFAULT_VISION_MODEL;
  return { baseUrl, model };
}

export function buildVisionPrompt(): string {
  const spanish = getActiveLanguage() === 'es';
  return [
    'Analyze this item of clothing. Return only a valid JSON object.',
    'Include exactly these fields:',
    spanish
      ? '- "name": a short Spanish name such as "Camiseta blanca".'
      : '- "name": a short English name such as "Oversized white T-shirt".',
    `- "category": one of these exact values: ${GARMENT_CATEGORIES.join(', ')}.`,
    spanish
      ? '- "tags": up to four lowercase Spanish style tags such as "fiesta", "trabajo".'
      : '- "tags": up to four short lowercase style tags such as "casual", "party", "work".',
    `- "colors": one or two of these exact values: ${GARMENT_COLORS.join(', ')}.`,
    '- "warmth": a number from 0 to 3 (0 = summer, 1 = mild, 2 = warm, 3 = winter).',
    'Return JSON only.',
  ].join('\n');
}

const DEFAULT_IMAGE_MIME = 'image/jpeg';

export function toVisionImageUrl(image: string): string {
  const prefix = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(image);
  if (prefix !== null) {
    const comma = image.indexOf(',');
    return `data:${(prefix[1] ?? DEFAULT_IMAGE_MIME).toLowerCase()};base64,${image.slice(
      comma + 1,
    )}`;
  }
  return `data:${DEFAULT_IMAGE_MIME};base64,${image}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function stripMarkdownFences(text: string): string {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(text);
  return (fenced !== null ? fenced[1] ?? text : text).trim();
}

export function extractJsonCandidate(text: string): string {
  const from = text.indexOf('{');
  if (from === -1) return text;
  for (let end = text.length - 1; end > from; end -= 1) {
    if (text[end] === '}') {
      return text.slice(from, end + 1);
    }
  }
  return text;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_');
}

const CATEGORY_ALIASES: ReadonlyMap<string, GarmentCategory> = new Map([
  ['t_shirt', 't_shirt'],
  ['tshirt', 't_shirt'],
  ['shirt', 'shirt'],
  ['dress_shirt', 'shirt'],
  ['sweater', 'sweater'],
  ['jumper', 'sweater'],
  ['hoodie', 'sweater'],
  ['trousers', 'pants'],
  ['pants', 'pants'],
  ['jeans', 'pants'],
  ['shorts', 'shorts'],
  ['skirt', 'skirt'],
  ['dress', 'dress'],
  ['coat', 'coat'],
  ['overcoat', 'coat'],
  ['jacket', 'jacket'],
  ['blazer', 'jacket'],
  ['sweatshirt', 'sweatshirt'],
  ['shoe', 'shoes'],
  ['shoes', 'shoes'],
  ['heel', 'shoes'],
  ['sneaker', 'sneakers'],
  ['sneakers', 'sneakers'],
  ['trainer', 'sneakers'],
  ['boot', 'boots'],
  ['boots', 'boots'],
  ['scarf', 'accessory'],
  ['hat', 'accessory'],
  ['cap', 'accessory'],
  ['belt', 'accessory'],
  ['gloves', 'accessory'],
  ['other', 'accessory'],
]);

export function mapCategory(raw: unknown): GarmentCategory {
  if (typeof raw !== 'string') return 'accessory';
  const normalized = normalize(raw.trim());
  if ((GARMENT_CATEGORIES as readonly string[]).includes(normalized)) {
    return normalized as GarmentCategory;
  }
  return CATEGORY_ALIASES.get(normalized) ?? 'accessory';
}

const COLOR_ALIASES: ReadonlyMap<string, GarmentColor> = new Map([
  ['black', 'black'],
  ['white', 'white'],
  ['grey', 'gray'],
  ['gray', 'gray'],
  ['blue', 'blue'],
  ['navy', 'navy'],
  ['sky', 'blue'],
  ['red', 'red'],
  ['green', 'green'],
  ['yellow', 'yellow'],
  ['orange', 'orange'],
  ['pink', 'pink'],
  ['purple', 'purple'],
  ['violet', 'purple'],
  ['lilac', 'purple'],
  ['brown', 'brown'],
  ['cream', 'beige'],
  ['sand', 'beige'],
  ['khaki', 'beige'],
]);

export function mapColor(raw: unknown): GarmentColor | null {
  if (typeof raw !== 'string') return null;
  const normalized = normalize(raw.trim());
  if ((GARMENT_COLORS as readonly string[]).includes(normalized)) {
    return normalized as GarmentColor;
  }
  return COLOR_ALIASES.get(normalized) ?? null;
}

export function mapWarmth(raw: unknown): GarmentWarmth {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  const clamped = Math.min(3, Math.max(0, Math.round(raw)));
  return clamped <= 0 ? 0 : clamped >= 3 ? 3 : (clamped as GarmentWarmth);
}

export function mapTags(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().toLowerCase();
    if (tag.length === 0 || tag.length > 24 || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length === 4) break;
  }
  return tags;
}

export async function recognizeGarment(
  base64Image: string,
  settings: VisionSettings,
  dependencies: {
    readonly fetchImpl?: FetchLike;
    readonly timeoutMs?: number;
  } = {},
): Promise<VisionSuggestion> {
  if (!isVisionConfigured(settings)) {
    throw new Error(t('vision.error.apiKey'));
  }

  const doFetch = dependencies.fetchImpl ?? fetch;
  const timeoutMs = dependencies.timeoutMs ?? VISION_TIMEOUT_MS;
  const { baseUrl, model } = resolveVisionConfig(settings);

  const url = `${baseUrl}/chat/completions`;
  const body = {
    model,
    temperature: VISION_TEMPERATURE,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: buildVisionPrompt() },
          {
            type: 'image_url',
            image_url: { url: toVisionImageUrl(base64Image) },
          },
        ],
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
    throw new Error(t('vision.error.unreachable'));
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(t('vision.error.http', { status: response.status }));
  }

  let outer: unknown;
  try {
    outer = JSON.parse(await response.text());
  } catch {
    throw new Error(t('vision.error.invalidJson'));
  }
  if (!isRecord(outer) || !Array.isArray(outer.choices) || outer.choices.length === 0) {
    throw new Error(t('vision.error.noChoices'));
  }
  const firstChoice = outer.choices[0] as unknown;
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    throw new Error(t('vision.error.format'));
  }
  const content = firstChoice.message.content;
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error(t('vision.error.noContent'));
  }

  const rawJson = extractJsonCandidate(stripMarkdownFences(content));
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error(t('vision.error.itemJson'));
  }
  if (!isRecord(parsed)) {
    throw new Error(t('vision.error.itemObject'));
  }

  const rawName = typeof parsed.name === 'string' ? parsed.name.trim() : '';
  if (rawName.length === 0) {
    throw new Error(t('vision.error.noName'));
  }

  const catalog = new Set<GarmentColor>();
  if (Array.isArray(parsed.colors)) {
    for (const raw of parsed.colors) {
      const mapped = mapColor(raw);
      if (mapped !== null) catalog.add(mapped);
    }
  }
  const colors: readonly GarmentColor[] = catalog.size > 0 ? Array.from(catalog) : ['gray'];

  return {
    name: rawName,
    category: mapCategory(parsed.category),
    tags: mapTags(parsed.tags),
    colors,
    warmth: mapWarmth(parsed.warmth),
  };
}
