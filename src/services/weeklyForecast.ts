import { type FetchLike, WEATHER_TIMEOUT_MS } from './weatherService';

export async function weeklyForecast(
  latitude: number,
  longitude: number,
  request: FetchLike = fetch,
): Promise<Record<string, number>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WEATHER_TIMEOUT_MS);
  try {
    const response = await request(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=temperature_2m_max&timezone=auto&forecast_days=7`,
      { signal: controller.signal },
    );
    if (!response.ok) return {};
    const daily = JSON.parse(await response.text())?.daily;
    const result: Record<string, number> = {};
    if (Array.isArray(daily?.time) && Array.isArray(daily.temperature_2m_max)) {
      daily.time.forEach((day: unknown, index: number) => {
        const value = daily.temperature_2m_max[index];
        if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(value))
          result[day] = value;
      });
    }
    return result;
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}
