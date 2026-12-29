import { createWeatherService } from '../../../src/services/weatherService';

function meteoResponse(
  temperatureC: number,
  ok = true,
): {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
} {
  return {
    ok,
    status: ok ? 200 : 500,
    text: async () =>
      JSON.stringify({
        latitude: 41.3,
        longitude: 2.1,
        current: { temperature_2m: temperatureC, wind_speed_10m: 5.1 },
      }),
  };
}

describe('createWeatherService', () => {
  it('fetches the temperature from Open-Meteo using coordinates', async () => {
    const fetchImpl = jest.fn(async () => meteoResponse(24.5));
    const service = createWeatherService();

    const result = await service.getCurrentTemperature(41.39, 2.17, { fetchImpl });

    expect(result).not.toBeNull();
    expect(result?.temperatureC).toBe(24.5);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url] = fetchImpl.mock.calls[0] as unknown as [string];
    expect(url).toContain('https://api.open-meteo.com/v1/forecast');
    expect(url).toContain('latitude=41.39');
    expect(url).toContain('longitude=2.17');
    expect(url).toContain('current=temperature_2m');
  });

  it('serves cached readings while the TTL is valid', async () => {
    const fetchImpl = jest.fn(async () => meteoResponse(10));
    let now = 1_000_000;
    const service = createWeatherService({ nowMs: () => now });

    const first = await service.getCurrentTemperature(0, 0, { fetchImpl });
    now += 29 * 60 * 1000;
    const second = await service.getCurrentTemperature(0, 0, { fetchImpl });

    expect(second).toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    now += 2 * 60 * 1000;
    await service.getCurrentTemperature(0, 0, { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('forces a fresh reading after invalidation', async () => {
    const fetchImpl = jest.fn(async () => meteoResponse(3.2));
    const service = createWeatherService();

    await service.getCurrentTemperature(41, 2, { fetchImpl });
    service.invalidate();
    await service.getCurrentTemperature(41, 2, { fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('skips requests for non-finite coordinates', async () => {
    const fetchImpl = jest.fn();
    const service = createWeatherService();
    await expect(service.getCurrentTemperature(Number.NaN, 0, { fetchImpl })).resolves.toBeNull();
    await expect(
      service.getCurrentTemperature(41, Number.POSITIVE_INFINITY, { fetchImpl }),
    ).resolves.toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('returns null for unsuccessful HTTP responses', async () => {
    const fetchImpl = jest.fn(async () => meteoResponse(1, false));
    const service = createWeatherService();
    await expect(service.getCurrentTemperature(41, 2, { fetchImpl })).resolves.toBeNull();
  });

  it('returns null on network errors', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new Error('offline');
    });
    const service = createWeatherService();
    await expect(service.getCurrentTemperature(41, 2, { fetchImpl })).resolves.toBeNull();
  });

  it('returns null when the response lacks a numeric temperature', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ current: { temperature_2m: 'n/d' } }),
    }));
    const service = createWeatherService();
    await expect(service.getCurrentTemperature(41, 2, { fetchImpl })).resolves.toBeNull();
  });

  it('returns null for invalid JSON', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => 'not json',
    }));
    const service = createWeatherService();
    await expect(service.getCurrentTemperature(41, 2, { fetchImpl })).resolves.toBeNull();
  });

  it('aborts a timed out request without throwing', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise<{ ok: boolean; status: number; text: () => Promise<string> }>(
          (_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          },
        ),
    );
    const service = createWeatherService();
    await expect(
      service.getCurrentTemperature(41, 2, { fetchImpl, timeoutMs: 1 }),
    ).resolves.toBeNull();
  });

  it('keeps separate caches per instance', async () => {
    const fetchImpl = jest.fn(async () => meteoResponse(7));
    const a = createWeatherService();
    const b = createWeatherService();

    await a.getCurrentTemperature(41, 2, { fetchImpl });
    await b.getCurrentTemperature(41, 2, { fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('weather cache isolation', () => {
  it('requests a new temperature when either coordinate changes', async () => {
    const service = createWeatherService();
    const fetchImpl = jest.fn(async () => meteoResponse(12));
    await service.getCurrentTemperature(40, -3, { fetchImpl });
    fetchImpl.mockResolvedValue(meteoResponse(25));
    expect((await service.getCurrentTemperature(40, 2, { fetchImpl }))?.temperatureC).toBe(25);
    await service.getCurrentTemperature(41, 2, { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('prevents stale responses from overwriting newer readings after invalidation', async () => {
    const service = createWeatherService();
    let finish!: (value: ReturnType<typeof meteoResponse>) => void;
    const pending = new Promise<ReturnType<typeof meteoResponse>>((resolve) => {
      finish = resolve;
    });
    const first = service.getCurrentTemperature(40, -3, { fetchImpl: () => pending });
    service.invalidate();
    const fetchImpl = jest.fn(async () => meteoResponse(30));
    await service.getCurrentTemperature(40, -3, { fetchImpl });
    finish(meteoResponse(10));
    await first;
    expect((await service.getCurrentTemperature(40, -3, { fetchImpl }))?.temperatureC).toBe(30);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
