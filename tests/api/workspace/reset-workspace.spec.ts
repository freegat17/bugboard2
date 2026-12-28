import type { APIResponse } from '@playwright/test';
import type { BaseClient } from '@/api/base-client';
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

// A successful reset, and the refusal of a tester, run only in a workspace the test registered itself:
// with a broken check the shared accounts would lose everything.

async function expectError(response: APIResponse, status: number, code: string): Promise<Schemas['Error']> {
  expect(response.status()).toBe(status);
  const body: Schemas['Error'] = await response.json();
  expect(body).toMatchSchema('Error');
  expect(body.code).toBe(code);
  return body;
}

async function read<Body>(client: BaseClient, path: string): Promise<Body> {
  const response = await client.send('GET', path);
  expect(response.status(), `GET ${path}`).toBe(200);
  return response.json();
}

/** What stays the same between two copies of the demo data: ids and times are new after a reset. */
const projectContent = ({ key, name, description }: Schemas['Project']) => ({ key, name, description });
const ticketContent = ({ title, description, status, priority, reporterId, assigneeId }: Schemas['Ticket']) => ({
  title,
  description,
  status,
  priority,
  reporterId,
  assigneeId,
});

test('204: admin returns the workspace to its starting state', { tag: [Tag.smoke, Tag.workspace] }, async ({
  ownWorkspace: { admin, owner },
  filledWorkspace: { initial, tester, projectId, reportId },
}) => {
  // Two empty lists would be equal too.
  expect(initial.projects, 'demo projects before').not.toHaveLength(0);
  expect(initial.tickets, 'demo tickets before').not.toHaveLength(0);

  const response = await admin.send('POST', '/workspace/reset');

  expect(response.status()).toBe(204);
  expect(await response.text()).toBe('');
  expect(await read<Schemas['User'][]>(admin, '/users'), 'users').toEqual([owner]);
  const projects = await read<Schemas['Project'][]>(admin, '/projects');
  expect(projects.map(projectContent), 'projects').toEqual(initial.projects.map(projectContent));
  expect(projects.map((project) => project.id)).not.toContain(projectId);
  const { items } = await read<Schemas['TicketList']>(admin, '/tickets?limit=100');
  expect(items.map(ticketContent), 'tickets').toEqual(initial.tickets.map(ticketContent));
  const [demo] = projects;
  expect(items.map((ticket) => ticket.projectId), 'project of the tickets').toEqual(items.map(() => demo.id));
  for (const { id } of items) {
    expect(await read<Schemas['Comment'][]>(admin, `/tickets/${id}/comments`), 'comments').toEqual([]);
  }
  const report = await admin.send('GET', `/reports/${reportId}`);
  expect(report.status(), 'the report').toBe(404);
  const me = await tester.send('GET', '/me');
  expect(me.status(), 'GET /me of the deleted tester').toBe(401);
});

test('403: a tester cannot reset, and the data stays', { tag: [Tag.workspace] }, async ({
  ownWorkspace: { admin },
  filledWorkspace: { tester, projectId },
}) => {
  const response = await tester.send('POST', '/workspace/reset');

  await expectError(response, 403, 'FORBIDDEN');
  const projects = await read<Schemas['Project'][]>(admin, '/projects');
  expect(projects.map((project) => project.id)).toContain(projectId);
});

test('401: without a token', { tag: [Tag.workspace] }, async ({ api }) => {
  const response = await api.send('POST', '/workspace/reset');

  await expectError(response, 401, 'UNAUTHORIZED');
});

test('204: a reset does not touch another workspace', { tag: [Tag.workspace] }, async ({
  adminApi,
  ticket,
  ownWorkspace,
}) => {
  const response = await ownWorkspace.admin.send('POST', '/workspace/reset');

  expect(response.status()).toBe(204);
  expect(await read<Schemas['Ticket']>(adminApi, `/tickets/${ticket.id}`), 'ticket of the shared workspace').toEqual(
    ticket,
  );
});
