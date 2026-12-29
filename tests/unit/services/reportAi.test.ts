import { reportAi } from '../../../src/services/reportAi';

test('only sends the feature and selected reason to an HTTPS reporting service', async () => {
  const send = jest.fn().mockResolvedValue({ ok: true });
  await expect(reportAi('photo', 'unsafe', 'http://example.test', send)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  await reportAi('outfit', 'other', 'https://example.test', send);
  expect(send).toHaveBeenCalledWith(
    'https://example.test',
    expect.objectContaining({ credentials: 'omit', body: '{"feature":"outfit","reason":"other"}' }),
  );
  send.mockResolvedValue({ ok: false });
  await expect(reportAi('photo', 'unsafe', 'https://example.test', send)).rejects.toThrow();
});
