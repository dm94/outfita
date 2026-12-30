import type { Garment, Outfit } from './types';
import { t } from '../i18n';

export function parsePrice(input: string): number | null | undefined {
  const text = input.trim();
  if (!text) return null;
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(text)) return undefined;
  return Math.round(Number(text.replace(',', '.')) * 100);
}

export function costPerWear(cents: number | null | undefined, count: number) {
  return cents != null && count > 0
    ? t('detail.costPerWear', { amount: (cents / 100 / count).toFixed(2) })
    : null;
}

export function similarNames(
  items: readonly Pick<Garment, 'category' | 'colors' | 'name'>[],
  draft: Pick<Garment, 'colors' | 'category'>,
) {
  return items
    .filter((g) => g.category === draft.category && g.colors.some((c) => draft.colors.includes(c)))
    .map((g) => g.name);
}

export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function weekFrom(start: Date) {
  return Array.from(
    { length: 7 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12),
  );
}

export function usageCalendar(items: readonly (Garment | Outfit)[]) {
  const history = new Map<string, string[]>();
  for (const item of items) {
    const counts = new Map<string, number>();
    for (const time of item.wornAt ?? (item.lastWornAt === null ? [] : [item.lastWornAt])) {
      const key = dateKey(new Date(time));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of counts) {
      const names = history.get(key) ?? [];
      names.push(count === 1 ? item.name : item.name + ' ×' + count);
      history.set(key, names);
    }
  }
  return history;
}

export function togglePlan(outfit: Outfit, day: string): Outfit {
  const dates = outfit.plannedDates ?? [];
  return {
    ...outfit,
    plannedDates: dates.includes(day) ? dates.filter((d) => d !== day) : [...dates, day].sort(),
  };
}

export function wornToday(item: Pick<Garment, 'lastWornAt'>, now: number) {
  return item.lastWornAt !== null && dateKey(new Date(item.lastWornAt)) === dateKey(new Date(now));
}

type Usage = Pick<Garment, 'name' | 'wearCount' | 'lastWornAt' | 'wornAt'>;

export function latestUsage(items: readonly Usage[]) {
  const time = items.reduce<number | null>(
    (last, item) =>
      item.lastWornAt !== null && (last === null || item.lastWornAt > last)
        ? item.lastWornAt
        : last,
    null,
  );
  if (time === null) return null;
  const group = items.filter((item) => item.lastWornAt === time);
  if (
    group.some(
      (item) =>
        !item.wornAt ||
        item.wornAt[item.wornAt.length - 1] !== time ||
        item.wornAt.length > item.wearCount ||
        (item.wornAt.length === 1 && item.wearCount > 1),
    )
  )
    return null;
  return { time, names: group.map((item) => item.name) };
}

export function withoutLastUsage<T extends Usage>(item: T, time: number): T {
  if (item.lastWornAt !== time || !item.wornAt) return item;
  const wornAt = item.wornAt.slice(0, -1);
  return {
    ...item,
    wornAt,
    lastWornAt: wornAt[wornAt.length - 1] ?? null,
    wearCount: item.wearCount - 1,
  };
}
