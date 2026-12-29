import { weeklyForecast } from '../../../src/services/weeklyForecast';
import { WEATHER_TIMEOUT_MS } from '../../../src/services/weatherService';

describe('weekly forecast', () => {
  it('requests seven days and preserves date alignment for missing values', async () => {
    const request = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          daily: {
            time: ['2026-12-29', '2026-12-30', '2026-12-31', 'today', '2027-01-02'],
            temperature_2m_max: [0, null, -1.5, 17],
          },
        }),
    }));
    expect(await weeklyForecast(40.4, -3.7, request)).toEqual({
      '2026-12-29': 0,
      '2026-12-31': -1.5,
    });
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(
        /latitude=40\.4&longitude=-3\.7.*daily=temperature_2m_max.*timezone=auto.*forecast_days=7/,
      ),
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it('allows planning offline and on invalid responses', async () => {
    const text = async () => 'no-json';
    expect(await weeklyForecast(0, 0, async () => ({ ok: true, status: 200, text }))).toEqual({});
    expect(await weeklyForecast(0, 0, async () => ({ ok: false, status: 500, text }))).toEqual({});
    expect(
      await weeklyForecast(0, 0, async () => {
        throw new Error('offline');
      }),
    ).toEqual({});
  });

  it('aborts stalled requests and clears the timer', async () => {
    jest.useFakeTimers();
    try {
      const result = weeklyForecast(
        0,
        0,
        (_, init) =>
          new Promise((resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('abort')));
          }),
      );
      jest.advanceTimersByTime(WEATHER_TIMEOUT_MS);
      expect(await result).toEqual({});
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});
