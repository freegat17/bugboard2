import type { APIResponse } from '@playwright/test';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';
import { projectKey } from '@/utils/project-key';
import { newProject } from '@test-data/project';

async function expectCreated(response: APIResponse): Promise<Schemas['Project']> {
  expect(response.status()).toBe(201);
  const body: Schemas['Project'] = await response.json();
  expect(body).toMatchSchema('Project');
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

test('201: admin creates a project, and it can be read back', { tag: [Tag.smoke, Tag.projects] }, async ({
  adminApi,
  postProject,
}) => {
  const data = newProject();

  const response = await postProject(data);

  const body = await expectCreated(response);
  expect(body).toMatchObject({ key: data.key, name: data.name, description: '' });
  const read = await adminApi.send('GET', `/projects/${body.id}`);
  expect(read.status(), 'GET after POST').toBe(200);
  expect(await read.json(), 'GET after POST').toEqual(body);
});

test('201: a tester creates a project', { tag: [Tag.projects] }, async ({ adminApi, testerApi, postProject }) => {
  const data = newProject();

  const response = await postProject(data, testerApi);

  const body = await expectCreated(response);
  expect(body).toMatchObject({ key: data.key, name: data.name });
  const read = await adminApi.send('GET', `/projects/${body.id}`);
  expect(read.status(), 'GET by the admin').toBe(200);
});

test('201: a key of 2 letters', { tag: [Tag.projects] }, async ({ ownWorkspace, postProject }) => {
  // A workspace of its own: there are few 2-letter keys, and they would collide in the shared one.
  const key = projectKey(2);

  const response = await postProject(newProject({ key }), ownWorkspace.admin);

  expect((await expectCreated(response)).key).toBe(key);
});

for (const key of ['A', 'ABCDEFG', 'abc', 'AB1', '', null]) {
  test(`422: key ${JSON.stringify(key)}`, { tag: [Tag.projects] }, async ({ postProject }) => {
    const response = await postProject({ ...newProject(), key });

    await expectInvalid(response, '/key');
  });
}

test('409: the key is taken in this workspace', { tag: [Tag.projects] }, async ({ project, postProject }) => {
  const response = await postProject(newProject({ key: project.key }));

  await expectError(response, 409, 'PROJECT_KEY_TAKEN');
});

test('201: the same key in another workspace', { tag: [Tag.projects] }, async ({
  project,
  ownWorkspace,
  postProject,
}) => {
  const response = await postProject(newProject({ key: project.key }), ownWorkspace.admin);

  expect((await expectCreated(response)).key).toBe(project.key);
});

test('201: the key of a deleted project is free again', { tag: [Tag.projects] }, async ({
  adminApi,
  project,
  postProject,
}) => {
  const deleted = await adminApi.send('DELETE', `/projects/${project.id}`);
  expect(deleted.status(), 'DELETE /projects/{id}').toBe(204);

  const response = await postProject(newProject({ key: project.key }));

  const body = await expectCreated(response);
  expect(body.key).toBe(project.key);
  expect(body.id).not.toBe(project.id);
});

for (const [title, fields] of [
  ['name of 1 character', { name: 'n' }],
  ['name of 80 characters', { name: 'n'.repeat(80) }],
  ['description of 500 characters', { description: 'd'.repeat(500) }],
] as const) {
  test(`201: ${title}`, { tag: [Tag.projects] }, async ({ postProject }) => {
    const response = await postProject(newProject(fields));

    expect(await expectCreated(response)).toMatchObject(fields);
  });
}

for (const [title, field, value] of [
  ['name of 0 characters', 'name', ''],
  ['name of 81 characters', 'name', 'n'.repeat(81)],
  ['name is null', 'name', null],
  ['description of 501 characters', 'description', 'd'.repeat(501)],
] as const) {
  test(`422: ${title}`, { tag: [Tag.projects] }, async ({ postProject }) => {
    const response = await postProject({ ...newProject(), [field]: value });

    await expectInvalid(response, `/${field}`);
  });
}

for (const field of ['key', 'name'] as const) {
  test(`422: ${field} is missing`, { tag: [Tag.projects] }, async ({ postProject }) => {
    // A field set to `undefined` is left out of the JSON that is sent.
    const response = await postProject({ ...newProject(), [field]: undefined });

    await expectInvalid(response, field);
  });
}

test('422: a field the API does not know (id)', { tag: [Tag.projects] }, async ({ postProject }) => {
  const response = await postProject({ ...newProject(), id: 1 });

  await expectInvalid(response, 'id');
});

// Turning a number into text and null into an empty description is intended (confirmed by the user).
test('201: name sent as a number', { tag: [Tag.projects] }, async ({ postProject }) => {
  const response = await postProject({ ...newProject(), name: 12345 });

  expect((await expectCreated(response)).name).toBe('12345');
});

test('201: description sent as null', { tag: [Tag.projects] }, async ({ postProject }) => {
  const response = await postProject({ ...newProject(), description: null });

  expect((await expectCreated(response)).description).toBe('');
});

test('401: without a token, nothing is created', { tag: [Tag.projects] }, async ({ api, adminApi, postProject }) => {
  const data = newProject();

  const response = await postProject(data, api);

  await expectError(response, 401, 'UNAUTHORIZED');
  const list = await adminApi.send('GET', '/projects');
  expect(list.status(), 'GET /projects').toBe(200);
  const projects: Schemas['Project'][] = await list.json();
  expect(projects.map((item) => item.key)).not.toContain(data.key);
});

// Known bug, expected for now (decided by the user): the body is checked before the token.
// When it is fixed, expect 401 UNAUTHORIZED.
test('422: a wrong body without a token', { tag: [Tag.projects] }, async ({ api, postProject }) => {
  const response = await postProject({}, api);

  await expectError(response, 422, 'VALIDATION_ERROR');
});
