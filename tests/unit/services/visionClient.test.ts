import {
  DEFAULT_VISION_BASE_URL,
  DEFAULT_VISION_MODEL,
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
} from '../../../src/domain/types';
import {
  extractJsonCandidate,
  isVisionConfigured,
  mapCategory,
  mapColor,
  mapTags,
  mapWarmth,
  recognizeGarment,
  resolveVisionConfig,
  stripMarkdownFences,
  VISION_TIMEOUT_MS,
} from '../../../src/services/visionClient';

const SETTINGS = {
  visionBaseUrl: 'https://my-proxy.example/v1/',
  visionModel: 'gpt-4o-mini',
  visionApiKey: 'sk-test-1234',
};

const BASE64 = 'aGVsbG8='; // "hello"

function openAiResponse(content: unknown | string, options?: { ok?: boolean; status?: number }) {
  const contentText = typeof content === 'string' ? content : JSON.stringify(content);
  return {
    ok: options?.ok ?? true,
    status: options?.status ?? 200,
    text: async () =>
      typeof content === 'string' && options?.ok === false
        ? content
        : JSON.stringify({
            choices: [{ message: { role: 'assistant', content: contentText } }],
          }),
  };
}

describe('isVisionConfigured / resolveVisionConfig', () => {
  it('requires a nonblank key', () => {
    expect(isVisionConfigured({ visionBaseUrl: '', visionModel: '', visionApiKey: '' })).toBe(
      false,
    );
    expect(isVisionConfigured({ visionBaseUrl: '', visionModel: '', visionApiKey: '   ' })).toBe(
      false,
    );
    expect(isVisionConfigured({ visionBaseUrl: '', visionModel: '', visionApiKey: 'sk-1' })).toBe(
      true,
    );
  });

  it('applies defaults and trims the base URL', () => {
    const resolved = resolveVisionConfig({ visionBaseUrl: '', visionModel: '', visionApiKey: 'k' });
    expect(resolved.baseUrl).toBe(DEFAULT_VISION_BASE_URL);
    expect(resolved.model).toBe(DEFAULT_VISION_MODEL);

    const custom = resolveVisionConfig({
      visionBaseUrl: 'https://proxy.example/v1/',
      visionModel: 'm',
      visionApiKey: 'k',
    });
    expect(custom.baseUrl).toBe('https://proxy.example/v1');
    expect(custom.model).toBe('m');
  });
});

describe('parse helpers', () => {
  it('strips JSON fences', () => {
    expect(stripMarkdownFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripMarkdownFences('{"a":1}')).toBe('{"a":1}');
  });

  it('extracts JSON from surrounding prose', () => {
    expect(extractJsonCandidate('Sure: {"a":1} thanks')).toBe('{"a":1}');
  });
});

describe('mapping model output to domain enums', () => {
  it('normalizes canonical categories', () => {
    expect(mapCategory('T-shirt')).toBe('t_shirt');
    expect(mapCategory('pants')).toBe('pants');
    expect(mapCategory('shorts')).toBe('shorts');
    expect(GARMENT_CATEGORIES).toContain(mapCategory('shoes'));
  });

  it('maps alternative category names', () => {
    expect(mapCategory('T-shirt')).toBe('t_shirt');
    expect(mapCategory('jeans')).toBe('pants');
    expect(mapCategory('sneakers')).toBe('sneakers');
    expect(mapCategory('hoodie')).toBe('sweater');
  });

  it('Unknown category → accessory (the user can correct it)', () => {
    expect(mapCategory(null)).toBe('accessory');
    expect(mapCategory('dress')).toBe('dress');
    expect(mapCategory('teapot')).toBe('accessory');
  });

  it('maps known colors and aliases and returns null for unknown colors', () => {
    expect(mapColor('black')).toBe('black');
    expect(mapColor('NAVY')).toBe('navy');
    expect(mapColor('Sky')).toBe('blue');
    expect(mapColor('magic')).toBeNull();
    expect(GARMENT_COLORS).toContain(mapColor('beige') ?? '');
  });

  it('clamps warmth to 0–3 and defaults to 1 for non-finite values', () => {
    expect(mapWarmth(0)).toBe(0);
    expect(mapWarmth(2)).toBe(2);
    expect(mapWarmth(9)).toBe(3);
    expect(mapWarmth(-2)).toBe(0);
    expect(mapWarmth(1.6)).toBe(2);
    expect(mapWarmth(null)).toBe(1);
  });

  it('normalizes and deduplicates tags up to 24 characters', () => {
    expect(mapTags(['Casual', 'casual', '', 'party'])).toEqual(['casual', 'party']);
    expect(mapTags('no-array')).toEqual([]);
    expect(mapTags(['a'.repeat(30)])).toEqual([]);
  });
});

describe('recognizeGarment', () => {
  it('rejects a missing key before contacting the service', async () => {
    const fetchImpl = jest.fn();
    await expect(
      recognizeGarment(
        BASE64,
        { visionBaseUrl: '', visionModel: '', visionApiKey: '' },
        { fetchImpl },
      ),
    ).rejects.toThrow('Add your API key');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('maps model JSON to domain enums and sends base64', async () => {
    const fetchImpl = jest.fn(async () =>
      openAiResponse({
        name: 'Oversized white T-shirt',
        category: 't-shirt',
        tags: ['Casual', 'casual', 'summer'],
        colors: ['white', 'Beige'],
        warmth: 1.4,
      }),
    );
    const suggestion = await recognizeGarment(BASE64, SETTINGS, { fetchImpl });

    expect(suggestion).toEqual({
      name: 'Oversized white T-shirt',
      category: 't_shirt',
      tags: ['casual', 'summer'],
      colors: ['white', 'beige'],
      warmth: 1,
    });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      { body: string; headers: Record<string, string> },
    ];
    expect(url).toBe('https://my-proxy.example/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer sk-test-1234');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.temperature).toBe(0);
    expect(body.messages[0].content[1].image_url.url).toBe(`data:image/jpeg;base64,${BASE64}`);
  });

  it('preserves the MIME type of a full data URI', async () => {
    const fetchImpl = jest.fn(async () =>
      openAiResponse({ name: 'Gorra', category: 'accessory', colors: ['black'], warmth: 0 }),
    );
    await recognizeGarment(`data:image/png;base64,${BASE64}`, SETTINGS, { fetchImpl });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, { body: string }];
    const body = JSON.parse(init.body);

    expect(body.messages[0].content[1].image_url.url).toBe(`data:image/png;base64,${BASE64}`);
  });

  it('extracts JSON from prose and Markdown fences', async () => {
    const json = JSON.stringify({
      name: 'Leather boots',
      category: 'boots',
      tags: ['autumn'],
      colors: ['brown'],
      warmth: 3,
    });
    const fetchImpl = jest.fn(async () =>
      openAiResponse(`Here you go:\n\`\`\`json\n${json}\n\`\`\`\nDone!`),
    );
    const suggestion = await recognizeGarment(BASE64, SETTINGS, { fetchImpl });
    expect(suggestion.category).toBe('boots');
    expect(suggestion.colors).toEqual(['brown']);
    expect(suggestion.warmth).toBe(3);
  });

  it('defaults to gray for unrecognized colors', async () => {
    const fetchImpl = jest.fn(async () =>
      openAiResponse({
        name: 'Bufanda',
        category: 'scarf',
        tags: [],
        colors: ['magic'],
        warmth: 2,
      }),
    );
    const suggestion = await recognizeGarment(BASE64, SETTINGS, { fetchImpl });
    expect(suggestion.colors).toEqual(['gray']);
    expect(suggestion.category).toBe('accessory');
  });

  it('reports a missing item name', async () => {
    const fetchImpl = jest.fn(async () => openAiResponse({ category: 't_shirt' }));
    await expect(recognizeGarment(BASE64, SETTINGS, { fetchImpl })).rejects.toThrow(
      'did not identify the item name',
    );
  });

  it('shows HTTP status without exposing the API key', async () => {
    const fetchImpl = jest.fn(async () => openAiResponse('ko', { ok: false, status: 401 }));
    await expect(recognizeGarment(BASE64, SETTINGS, { fetchImpl })).rejects.toThrow('401');
    const errorText = await recognizeGarment(BASE64, SETTINGS, { fetchImpl }).catch(
      (e: Error) => e.message,
    );
    expect(errorText).not.toContain('sk-test-1234');
  });

  it('reports network errors', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new Error('network down');
    });
    await expect(recognizeGarment(BASE64, SETTINGS, { fetchImpl })).rejects.toThrow(
      'Could not reach',
    );
  });

  it('aborts requests at the configured deadline', async () => {
    const fetchImpl = jest.fn(
      async (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    await expect(recognizeGarment(BASE64, SETTINGS, { fetchImpl, timeoutMs: 1 })).rejects.toThrow(
      'Could not reach',
    );
  });

  it('reports missing choices', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => '{"choices": []}',
    }));
    await expect(recognizeGarment(BASE64, SETTINGS, { fetchImpl })).rejects.toThrow('choices');
  });

  it('exports a 30 second timeout', () => {
    expect(VISION_TIMEOUT_MS).toBe(30_000);
  });
});
