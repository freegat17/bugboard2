import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { registration } from '@test-data/registration';

test('401: wrong password and unknown email answer the same', { tag: [Tag.auth] }, async ({
  api,
  registeredAccount: { email, password },
}) => {
  const wrong = await api.send('POST', '/auth/login', { data: { email, password: `${password}y` } });
  expect(wrong.status(), 'wrong password').toBe(401);
  const wrongBody: Schemas['Error'] = await wrong.json();
  expect(wrongBody, 'wrong password').toMatchSchema('Error');
  expect(wrongBody.code, 'wrong password').toBe('UNAUTHORIZED');

  const unknown = await api.send('POST', '/auth/login', { data: { email: registration().email, password } });
  expect(unknown.status(), 'unknown email').toBe(401);
  // The same body: the answer does not tell whether the email is registered.
  expect(await unknown.json(), 'unknown email: the body differs from the wrong password one').toEqual(wrongBody);
});
