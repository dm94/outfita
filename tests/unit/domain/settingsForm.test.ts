import {
  isTrustedTransport,
  keyForEndpoint,
  parseCoordinate,
} from '../../../src/domain/settingsForm';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_VISION_BASE_URL,
  validateSettings,
} from '../../../src/domain';

const saved = { visionBaseUrl: '', visionApiKey: 'test' };
it('never reuses a stored key with a different endpoint', () => {
  expect(keyForEndpoint(saved, DEFAULT_VISION_BASE_URL + '/', '', false)).toBe('test');
  expect(keyForEndpoint(saved, 'https://example.org', '', false)).toBe('');
  expect(keyForEndpoint(saved, 'https://example.org', ' new ', false)).toBe('new');
  expect(keyForEndpoint(saved, '', '', true)).toBe('');
});

it('accepts decimal coordinates and rejects partial or invalid input', () => {
  expect(parseCoordinate(' -3,7 ')).toBe(-3.7);
  expect(parseCoordinate(' ')).toBeNull();
  for (const [lat, lon] of [
    ['', '2'],
    ['1', ''],
    ['abc', ''],
    ['', 'abc'],
    ['91', '0'],
    ['0', '-181'],
  ] as const) {
    expect(
      validateSettings({
        ...DEFAULT_APP_SETTINGS,
        latitude: parseCoordinate(lat),
        longitude: parseCoordinate(lon),
      }).valid,
    ).toBe(false);
  }
  expect(validateSettings({ ...DEFAULT_APP_SETTINGS, latitude: 0, longitude: 0 }).valid).toBe(true);
});

it('accepts HTTPS providers without credentials, queries or fragments', () => {
  for (const url of ['', 'https://provider.test/v1', 'https://example.org:8080/api/'])
    expect(isTrustedTransport(url)).toBe(true);
  for (const url of [
    'http://example.org',
    'https://user:pass@example.org',
    'https://test.org?q=token',
    'https://example.org/v1#secret',
    'file:///example',
  ])
    expect(isTrustedTransport(url)).toBe(false);
});
