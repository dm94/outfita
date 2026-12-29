export type AiFeature = 'outfit' | 'photo';
export type AiReason = 'unsafe' | 'misleading' | 'other';

// The public URL must accept anonymous reports. Never embed a service credential.
export const REPORT_URL: string = '';

export async function reportAi(
  feature: AiFeature,
  reason: AiReason,
  url = REPORT_URL,
  send = fetch,
): Promise<void> {
  if (!url.startsWith('https://')) throw Error('Reporting is not configured.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const result = await send(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({ feature, reason }),
      signal: controller.signal,
    });
    if (!result.ok) throw Error('Report was not accepted.');
  } finally {
    clearTimeout(timeout);
  }
}
