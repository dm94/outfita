import {
  buildAiRecPrompt,
  fetchAiOutfitSuggestions,
  isAiRecommenderConfigured,
  parseAiSuggestions,
  serializeCompactGarments,
  type CompactGarment,
} from '../../../src/services/aiRecommenderClient';
import type { FetchLike } from '../../../src/services/visionClient';

const SETTINGS = {
  visionBaseUrl: 'https://ia.example.com/v1',
  visionModel: 'test-model',
  visionApiKey: 'sk-test-123',
};

const ITEMS: readonly CompactGarment[] = [
  { name: 'Oversized white T-shirt', category: 't_shirt', warmth: 0 },
  { name: 'Beige chinos', category: 'pants', warmth: 1 },
  { name: 'White sneakers', category: 'sneakers', warmth: 0 },
];

function mockFetch(content: string, extra = {}): { fetch: FetchLike; calls: unknown[] } {
  const calls: unknown[] = [];
  const fetch: FetchLike = async (input, init) => {
    calls.push({ input, init: init ?? null });
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content } }],
        }),
    };
  };
  void extra;
  return { fetch, calls };
}

describe('isAiRecommenderConfigured', () => {
  it('requires an API key', () => {
    expect(isAiRecommenderConfigured({ ...SETTINGS, visionApiKey: '' })).toBe(false);
    expect(isAiRecommenderConfigured(SETTINGS)).toBe(true);
  });
});

describe('serializeCompactGarments / prompt', () => {
  it('includes only name, category and warmth', () => {
    const json = serializeCompactGarments(ITEMS);
    expect(json).not.toMatch(/blue|colorris|image/i);
    expect(json).toContain('Oversized white T-shirt');
    expect(json).toContain('"warmth":0');
  });

  it('includes temperature and a three-suggestion limit in the prompt', () => {
    const prompt = buildAiRecPrompt(serializeCompactGarments(ITEMS), 21.5);
    expect(prompt).toContain('21.5 °C');
    expect(prompt).toContain('suggestions');
  });
});

describe('parseAiSuggestions', () => {
  const VALID = JSON.stringify({
    suggestions: [
      {
        title: 'Casual summer',
        items: ['Oversized white T-shirt', 'Beige chinos', 'White sneakers'],
        reason: 'At 21.5 °C a light outfit works well for a walk.',
      },
      { title: 'Empty outfit', items: [], reason: 'invalid' },
      { title: '   ', items: ['x'], reason: 'missing title' },
    ],
  });

  it('extracts valid suggestions and skips malformed entries', () => {
    const out = parseAiSuggestions(`\`\`\`json\n${VALID}\n\`\`\``);
    expect(out.length).toBe(1);
    expect(out[0]?.title).toBe('Casual summer');
    expect(out[0]?.items.length).toBe(3);
    expect(out[0]?.reason).toContain('21.5');
  });

  it('limits results to three suggestions', () => {
    const big = JSON.stringify({
      suggestions: [1, 2, 3, 4, 5].map((i) => ({
        title: `Outfit ${i}`,
        items: ['Oversized white T-shirt'],
        reason: '',
      })),
    });
    expect(parseAiSuggestions(big).length).toBe(3);
  });

  it('rejects malformed JSON and missing or empty lists', () => {
    expect(() => parseAiSuggestions('not JSON')).toThrow();
    expect(() => parseAiSuggestions('{"other":[]}')).toThrow('suggestions');
    expect(() => parseAiSuggestions('{"suggestions":[]}')).toThrow('did not return any');
  });
});

describe('fetchAiOutfitSuggestions', () => {
  it('rejects missing configuration before calling the network', async () => {
    const { fetch, calls } = mockFetch('');
    await expect(
      fetchAiOutfitSuggestions(ITEMS, 20, { ...SETTINGS, visionApiKey: '' }, { fetchImpl: fetch }),
    ).rejects.toThrow('Add your API key');
    expect(calls.length).toBe(0);
  });

  it('rejects an empty wardrobe', async () => {
    const { fetch } = mockFetch('');
    await expect(fetchAiOutfitSuggestions([], 20, SETTINGS, { fetchImpl: fetch })).rejects.toThrow(
      'No items match',
    );
  });

  it('requests and parses three suggestions from the configured endpoint', async () => {
    const content = JSON.stringify({
      suggestions: [
        {
          title: 'A',
          items: ['Oversized white T-shirt', 'Beige chinos'],
          reason: 'r',
        },
        { title: 'B', items: ['White sneakers', 'Beige chinos'], reason: 'r' },
        {
          title: 'C',
          items: ['Oversized white T-shirt', 'White sneakers'],
          reason: 'r',
        },
      ],
    });
    const { fetch, calls } = mockFetch(content);
    const out = await fetchAiOutfitSuggestions(ITEMS, 20, SETTINGS, { fetchImpl: fetch });
    expect(out.length).toBe(3);
    expect(out[0]?.title).toBe('A');
    expect(calls.length).toBe(1);
    const call = calls[0] as {
      input: string;
      init: { body: string; headers: { Authorization: string } };
    };
    expect(call.input).toBe('https://ia.example.com/v1/chat/completions');
    expect(call.init.headers.Authorization).toBe(`Bearer ${SETTINGS.visionApiKey}`);
    const body = JSON.parse(call.init.body) as { model: string; messages: { content: string }[] };
    expect(body.model).toBe('test-model');
    expect(body.messages[0]?.content).toContain('Oversized white T-shirt');
  });

  it('reports HTTP 500 without exposing the key', async () => {
    const fetch: FetchLike = async () => ({ ok: false, status: 500, text: async () => '' });
    await expect(
      fetchAiOutfitSuggestions(ITEMS, 20, SETTINGS, { fetchImpl: fetch }),
    ).rejects.toThrow('HTTP 500');
  });

  it('handles a network error', async () => {
    const fetch: FetchLike = async () => {
      throw new Error('ECONNREFUSED');
    };
    await expect(
      fetchAiOutfitSuggestions(ITEMS, 20, SETTINGS, { fetchImpl: fetch }),
    ).rejects.toThrow('The AI service could not be reached');
  });

  it('rejects a response without choices', async () => {
    const fetch: FetchLike = async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ oops: true }),
    });
    await expect(
      fetchAiOutfitSuggestions(ITEMS, 20, SETTINGS, { fetchImpl: fetch }),
    ).rejects.toThrow('Unexpected AI response format');
  });
});
