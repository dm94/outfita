export interface WeatherSnapshot {
  readonly temperatureC: number;

  readonly fetchedAtMs: number;
}

export type WeatherResult = WeatherSnapshot | null;

export type FetchLike = (
  input: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export const DEFAULT_WEATHER_TTL_MS = 30 * 60 * 1000;

export const WEATHER_TIMEOUT_MS = 10_000;

export interface WeatherService {
  getCurrentTemperature(
    latitude: number,
    longitude: number,
    dependencies?: { readonly fetchImpl?: FetchLike; readonly timeoutMs?: number },
  ): Promise<WeatherResult>;

  invalidate(): void;
}

export function createWeatherService(
  options: {
    readonly ttlMs?: number;
    readonly nowMs?: () => number;
  } = {},
): WeatherService {
  const ttlMs = options.ttlMs ?? DEFAULT_WEATHER_TTL_MS;
  const nowMs = options.nowMs ?? (() => Date.now());
  let cached: { latitude: number; longitude: number; snapshot: WeatherSnapshot } | null = null;
  let generation = 0;

  return {
    invalidate(): void {
      generation += 1;
      cached = null;
    },

    async getCurrentTemperature(latitude, longitude, dependencies = {}): Promise<WeatherResult> {
      const doFetch = dependencies.fetchImpl ?? fetch;
      const timeoutMs = dependencies.timeoutMs ?? WEATHER_TIMEOUT_MS;

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      const now = nowMs();
      if (
        cached?.latitude === latitude &&
        cached.longitude === longitude &&
        now - cached.snapshot.fetchedAtMs < ttlMs
      ) {
        return cached.snapshot;
      }

      const requestId = ++generation;
      const url =
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${latitude}&longitude=${longitude}` +
        '&current=temperature_2m';

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await doFetch(url, { signal: controller.signal });
        if (!response.ok) return null;

        const parsed: unknown = JSON.parse(await response.text());
        const current =
          typeof parsed === 'object' &&
          parsed !== null &&
          !Array.isArray(parsed) &&
          typeof (parsed as Record<string, unknown>).current === 'object'
            ? ((parsed as Record<string, unknown>).current as Record<string, unknown>)
            : null;
        const temperature = current?.temperature_2m;
        if (typeof temperature !== 'number' || !Number.isFinite(temperature)) {
          return null;
        }
        const snapshot = { temperatureC: temperature, fetchedAtMs: now };
        if (requestId === generation) cached = { latitude, longitude, snapshot };
        return snapshot;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const weatherService = createWeatherService();
