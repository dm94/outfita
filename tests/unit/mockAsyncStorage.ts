// Provides a fully spyable AsyncStorage replacement backed by a plain Map.
// Import this in your unit tests and use Jest spies to assert on calls.
// Usage in a beforeEach:
//   import { createMockAsyncStorage } from './mockAsyncStorage';
//   let mock: ReturnType<typeof createMockAsyncStorage>;
//   beforeEach(() => {
//     mock = createMockAsyncStorage();
//     jest.spyOn(mock, 'getItem');
//     jest.spyOn(mock, 'setItem');
//     jest.spyOn(mock, 'removeItem');
//     jest.spyOn(mock, 'multiGet');
//   });
//   afterEach(() => {
//     jest.restoreAllMocks();
//   });
// For integration tests use InMemoryRepository directly instead.

export interface MockAsyncStorage {
  store: Map<string, string>;
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  multiGet: (keys: readonly string[]) => Promise<readonly (readonly [string, string | null])[]>;
}

/**
 * Create a fresh mock AsyncStorage instance backed by a Map.
 * Each call returns an independent instance — use this in `beforeEach`.
 */
export function createMockAsyncStorage(): MockAsyncStorage {
  const store = new Map<string, string>();

  return {
    store,

    getItem: jest.fn(async (key: string): Promise<string | null> => {
      return store.get(key) ?? null;
    }),

    setItem: jest.fn(async (key: string, value: string): Promise<void> => {
      store.set(key, value);
    }),

    removeItem: jest.fn(async (key: string): Promise<void> => {
      store.delete(key);
    }),

    multiGet: jest.fn(
      async (keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]> => {
        return keys.map((k) => [k, store.get(k) ?? null] as const);
      },
    ),
  };
}

/**
 * Pre-populate the mock store with raw JSON strings.
 * Useful for setting up a corrupted-state or partial-state scenario.
 *
 * Usage:
 *   const mock = createMockAsyncStorage();
 *   populateMockStore(mock, {
 *     'outfita.products.v1': '[{ "id": "p1", ... }]',
 *     'outfita.ean.v1': 'not-valid-json',
 *   });
 */
export function populateMockStore(mock: MockAsyncStorage, entries: Record<string, string>): void {
  for (const [key, value] of Object.entries(entries)) {
    mock.store.set(key, value);
  }
}
