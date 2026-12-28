import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { BadRequestError } from '@/schemas/bad-request';
import { emailOf, passwordOf } from '@test-data/registration';
import { newTester } from '@test-data/user';

const USER_FIELDS = ['createdAt', 'email', 'id', 'name', 'role'];

async function expectCreated(response: APIResponse): Promise<Schemas['User']> {
  expect(response.status()).toBe(201);
  const body: Schemas['User'] = await response.json();
  expect(body).toMatchSchema('User');
  expect(Object.keys(body).sort()).toEqual(USER_FIELDS);
  return body;
}

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

/** 422 with exactly one problem, in this field: the refusal has no other cause. */
async function expectInvalid(response: APIResponse, path: string): Promise<void> {
  const body = await expectError(response, 422, 'VALIDATION_ERROR');
  expect(body.details?.map((detail) => detail.path)).toEqual([path]);
}

async function loginStatus(api: BaseClient, { email, password }: { email: string; password: string }) {
  const response = await api.send('POST', '/auth/login', { data: { email, password } });
  return response.status();
}

test('201: a user without a role becomes a tester, is listed and can log in', { tag: [Tag.smoke, Tag.users] }, async ({
  api,
  adminApi,
  postUser,
}) => {
  const data = newTester({ role: undefined });

  const response = await postUser(data);

  const body = await expectCreated(response);
  expect(body).toMatchObject({ email: data.email, name: data.name, role: 'tester' });
  const list = await adminApi.send('GET', '/users');
  expect(list.status(), 'GET /users after POST').toBe(200);
  const users: Schemas['User'][] = await list.json();
  expect(users.find((user) => user.id === body.id), 'GET /users: the new user').toEqual(body);
  expect(await loginStatus(api, data), 'login of the new user').toBe(200);
});

test('201: a new admin can add users to the same workspace', { tag: [Tag.users] }, async ({
  api,
  adminApi,
  clientWith,
  postUser,
}) => {
  const data = newTester({ role: 'admin' });

  const response = await postUser(data);

  expect((await expectCreated(response)).role).toBe('admin');
  const login = await api.send('POST', '/auth/login', { data: { email: data.email, password: data.password } });
  expect(login.status(), 'login of the new admin').toBe(200);
  const { token }: Schemas['AuthResponse'] = await login.json();
  const byNewAdmin = await postUser(newTester(), clientWith(token));
  expect(byNewAdmin.status(), 'POST /users by the new admin').toBe(201);
  const { id }: Schemas['User'] = await byNewAdmin.json();
  const list = await adminApi.send('GET', '/users');
  expect(list.status(), 'GET /users by the first admin').toBe(200);
  const users: Schemas['User'][] = await list.json();
  expect(users.map((user) => user.id), 'GET /users: the user added by the new admin').toContain(id);
});

test('201: an email in capital letters is stored in small letters', { tag: [Tag.users] }, async ({ api, postUser }) => {
  const data = newTester();
  const upper = data.email.toUpperCase();

  const response = await postUser({ ...data, email: upper });

  expect((await expectCreated(response)).email).toBe(data.email.toLowerCase());
  expect(await loginStatus(api, { email: upper, password: data.password }), 'login').toBe(200);
});

test('401: without a token, nobody is created', { tag: [Tag.users] }, async ({ api, postUser }) => {
  const data = newTester();

  const response = await postUser(data, api);

  await expectError(response, 401, 'UNAUTHORIZED');
  expect(await loginStatus(api, data), 'login with the refused data').toBe(401);
});

test('403: a tester cannot add users', { tag: [Tag.users] }, async ({ api, testerApi, postUser }) => {
  const data = newTester();

  const response = await postUser(data, testerApi);

  await expectError(response, 403, 'FORBIDDEN');
  expect(await loginStatus(api, data), 'login with the refused data').toBe(401);
});

test('409: email of an existing user, in any letter case', { tag: [Tag.users] }, async ({
  postUser,
  disposableTester: { email },
}) => {
  const same = await postUser(newTester({ email }));
  await expectError(same, 409, 'EMAIL_TAKEN');

  const upper = await postUser(newTester({ email: email.toUpperCase() }));
  await expectError(upper, 409, 'EMAIL_TAKEN');
});

test('409: email of a user from another workspace', { tag: [Tag.users] }, async ({ postUser, ownWorkspace }) => {
  const response = await postUser(newTester({ email: ownWorkspace.owner.email }));

  await expectError(response, 409, 'EMAIL_TAKEN');
});

for (const length of [8, 100]) {
  test(`201: password of ${length} characters`, { tag: [Tag.users] }, async ({ api, postUser }) => {
    const data = newTester({ password: passwordOf(length) });

    const response = await postUser(data);

    await expectCreated(response);
    expect(await loginStatus(api, data), 'login').toBe(200);
  });
}

for (const length of [7, 101]) {
  test(`422: password of ${length} characters`, { tag: [Tag.users] }, async ({ postUser }) => {
    const response = await postUser(newTester({ password: passwordOf(length) }));

    await expectInvalid(response, '/password');
  });
}

for (const length of [1, 80]) {
  test(`201: name of ${length} characters`, { tag: [Tag.users] }, async ({ postUser }) => {
    const name = 'n'.repeat(length);

    const response = await postUser(newTester({ name }));

    expect((await expectCreated(response)).name).toBe(name);
  });
}

for (const length of [0, 81]) {
  test(`422: name of ${length} characters`, { tag: [Tag.users] }, async ({ postUser }) => {
    const response = await postUser(newTester({ name: 'n'.repeat(length) }));

    await expectInvalid(response, '/name');
  });
}

test('201: email of 200 characters', { tag: [Tag.users] }, async ({ postUser }) => {
  const email = emailOf(200);
  expect(email, 'test data: email length').toHaveLength(200);

  const response = await postUser(newTester({ email }));

  expect((await expectCreated(response)).email).toBe(email);
});

test('422: email of 201 characters', { tag: [Tag.users] }, async ({ postUser }) => {
  const email = emailOf(201);
  expect(email, 'test data: email length').toHaveLength(201);

  const response = await postUser(newTester({ email }));

  await expectInvalid(response, '/email');
});

for (const field of ['email', 'password', 'name'] as const) {
  test(`422: ${field} is missing`, { tag: [Tag.users] }, async ({ postUser }) => {
    // A field set to `undefined` is left out of the JSON that is sent.
    const response = await postUser({ ...newTester(), [field]: undefined });

    await expectInvalid(response, field);
  });
}

test('422: a field the API does not know (id)', { tag: [Tag.users] }, async ({ postUser }) => {
  const response = await postUser({ ...newTester(), id: 999 });

  await expectInvalid(response, 'id');
});

const invalid: { title: string; field: 'email' | 'password' | 'name' | 'role'; value: unknown }[] = [
  { title: 'malformed email', field: 'email', value: 'qa-pw-not-an-email' },
  { title: 'unknown role', field: 'role', value: 'owner' },
  ...(['email', 'password', 'name', 'role'] as const).flatMap((field) => [
    { title: `${field} is null`, field, value: null },
    { title: `${field} is an object`, field, value: { a: 1 } },
  ]),
  { title: 'email is a number', field: 'email', value: 12345 },
  { title: 'email is empty', field: 'email', value: '' },
  { title: 'password is true', field: 'password', value: true },
  { title: 'password is empty', field: 'password', value: '' },
  { title: 'role is empty', field: 'role', value: '' },
  { title: 'role in another letter case', field: 'role', value: 'Admin' },
  { title: 'role is a number', field: 'role', value: 1 },
  { title: 'role is true', field: 'role', value: true },
];

for (const { title, field, value } of invalid) {
  test(`422: ${title}`, { tag: [Tag.users] }, async ({ postUser }) => {
    const response = await postUser({ ...newTester(), [field]: value });

    await expectInvalid(response, `/${field}`);
  });
}

test('400: broken JSON', { tag: [Tag.users] }, async ({ adminApi }) => {
  // A Buffer is sent as it is; a string would be turned into valid JSON.
  const response = await adminApi.send('POST', '/users', {
    data: Buffer.from('{'),
    headers: { 'Content-Type': 'application/json' },
  });

  expect(response.status()).toBe(400);
  expect(BadRequestError.parse(await response.json()).code).toBe('BAD_REQUEST');
});

// The description says text; turning other values into text is intended (confirmed by the user).
test('201: password and name sent as numbers', { tag: [Tag.users] }, async ({ api, postUser }) => {
  const data = newTester();

  const response = await postUser({ ...data, name: 12345, password: 12345678 });

  expect((await expectCreated(response)).name).toBe('12345');
  expect(await loginStatus(api, { email: data.email, password: '12345678' }), 'login').toBe(200);
});

for (const [value, stored] of [
  [true, 'true'],
  [false, 'false'],
  [['abc'], 'abc'],
] as const) {
  test(`201: name sent as ${JSON.stringify(value)}`, { tag: [Tag.users] }, async ({ postUser }) => {
    const response = await postUser({ ...newTester(), name: value });

    expect((await expectCreated(response)).name).toBe(stored);
  });
}

// Known bug, expected for now (decided by the user): the body is checked before the token and the role.
// When it is fixed, expect 401 UNAUTHORIZED without a token and 403 FORBIDDEN for a tester.
test('422: an empty body without a token', { tag: [Tag.users] }, async ({ api, postUser }) => {
  const response = await postUser({}, api);

  await expectError(response, 422, 'VALIDATION_ERROR');
});

test('422: an empty body from a tester', { tag: [Tag.users] }, async ({ testerApi, postUser }) => {
  const response = await postUser({}, testerApi);

  await expectError(response, 422, 'VALIDATION_ERROR');
});
