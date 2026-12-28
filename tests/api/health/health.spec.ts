import { Tag } from '@/config/tags';
import { expect, test } from '@/fixtures';

test('service answers', { tag: [Tag.smoke] }, async ({ api }) => {
  // No leading slash needed: the client adds the path to BASE_URL, including its own path.
  const response = await api.send('GET', '/health');

  expect(response.status()).toBe(200);
  const body: { status: string; version: string } = await response.json();
  expect(body.status).toBe('ok');
  expect(body.version).toEqual(expect.any(String));
});
