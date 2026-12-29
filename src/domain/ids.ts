// Uses globalThis.crypto.randomUUID() when available (Node 14.17+, all modern browsers).
// Falls back to a deterministic fallback for environments without crypto.
// A custom generator can be injected for deterministic test runs.

/** Standard UUID v4 regex — used for format validation in tests */
export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Module-level generator reference (mutable for injection)
let _generator: () => string = uuidV4;

function uuidV4(): string {
  try {
    const crypto = (globalThis as any).crypto;
    if (crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to fallback
  }
  return fallbackUuidV4();
}

/** Deterministic fallback using Math.random() — not cryptographically safe */
function fallbackUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r % 4) + 8;
    return v.toString(16);
  });
}

/**
 * Returns a new UUID v4 string.
 * The generator can be replaced with `setCustomIdGenerator(fn)` for deterministic
 * test sequences.
 */
export function newId(): string {
  return _generator();
}

/**
 * Replace the ID generator (e.g. for deterministic test sequences).
 * Returns the previous generator so it can be restored.
 */
export function setCustomIdGenerator(fn: () => string): void {
  _generator = fn;
}

/**
 * Reset to the native crypto-based UUID v4 generator.
 * Also called in the test `beforeEach` to prevent cross-test pollution.
 */
export function resetIdGenerator(): void {
  _generator = uuidV4;
}
