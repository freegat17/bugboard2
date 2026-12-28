import type { APIResponse } from '@playwright/test';
import { newProject } from '@test-data/project';
import { BaseClient } from '../api/base-client';
import { clientFor, type Schemas } from './api.fixture';
import { test as base } from './projects.fixture';

/** A temporary tester of the shared workspace with a session of their own. */
type TemporaryTester = { id: number; api: BaseClient };

type TicketsFixtures = {
  /** A ticket in `project`, reported by the shared admin. It is deleted together with the project. */
  ticket: Schemas['Ticket'];
  /** A ticket in a second project of its own: what a deletion elsewhere must leave in place. */
  neighbourTicket: Schemas['Ticket'];
  firstTester: TemporaryTester;
  secondTester: TemporaryTester;
  /** A ticket, a comment and a report in `ownWorkspace`: for the shared accounts they are foreign. */
  foreignTicket: { projectId: number; ticketId: number; commentId: number; reportId: number };
  /** A project with 1 open, 2 in progress, 3 resolved and 4 closed tickets: no two counts are equal. */
  projectWithStatuses: Schemas['Project'];
};

async function createdBody<Body>(response: APIResponse, status: number, what: string): Promise<Body> {
  if (response.status() !== status) {
    throw new Error(`${what} answered ${response.status()}: ${await response.text()}`);
  }
  return (await response.json()) as Body;
}

async function addTicket(client: BaseClient, projectId: number): Promise<Schemas['Ticket']> {
  const response = await client.send('POST', '/tickets', { data: { projectId, title: 'qa-pw ticket' } });
  return createdBody(response, 201, 'Creating the ticket');
}

async function temporaryTester(
  api: BaseClient,
  clientWith: (token: string) => BaseClient,
  account: { id: number; email: string; password: string },
): Promise<TemporaryTester> {
  const response = await api.send('POST', '/auth/login', {
    data: { email: account.email, password: account.password },
  });
  const { token } = await createdBody<Schemas['AuthResponse']>(response, 200, 'Logging in');
  return { id: account.id, api: clientWith(token) };
}

export const test = base.extend<TicketsFixtures>({
  ticket: async ({ adminApi, project }, use) => use(await addTicket(adminApi, project.id)),
  neighbourTicket: async ({ adminApi }, use) => {
    const response = await adminApi.send('POST', '/projects', { data: newProject() });
    const project = await createdBody<Schemas['Project']>(response, 201, 'Creating the project');
    await use(await addTicket(adminApi, project.id));
    const deleted = await adminApi.send('DELETE', `/projects/${project.id}`);
    if (deleted.status() !== 204) {
      throw new Error(`Deleting the project answered ${deleted.status()}: ${await deleted.text()}`);
    }
  },
  firstTester: async ({ api, clientWith, disposableTester }, use) =>
    use(await temporaryTester(api, clientWith, disposableTester)),
  secondTester: async ({ api, clientWith, secondDisposableTester }, use) =>
    use(await temporaryTester(api, clientWith, secondDisposableTester)),
  foreignTicket: async ({ ownWorkspace, foreignProject }, use) => {
    const { admin } = ownWorkspace;
    const ticket = await addTicket(admin, foreignProject.id);
    const comment = await createdBody<Schemas['Comment']>(
      await admin.send('POST', `/tickets/${ticket.id}/comments`, { data: { body: 'qa-pw foreign comment' } }),
      201,
      'Creating the comment',
    );
    const report = await createdBody<Schemas['Report']>(
      await admin.send('POST', '/reports', { data: { projectId: foreignProject.id } }),
      202,
      'Creating the report',
    );
    await use({ projectId: foreignProject.id, ticketId: ticket.id, commentId: comment.id, reportId: report.id });
  },
  projectWithStatuses: async ({ request, project }, use) => {
    const admin = clientFor(request, 'admin');
    const path = ['in_progress', 'resolved', 'closed'];
    // How many tickets end in each status, as the number of moves from `open`.
    const moves = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3];
    for (const count of moves) {
      const ticket = await addTicket(admin, project.id);
      for (const status of path.slice(0, count)) {
        const moved = await admin.send('POST', `/tickets/${ticket.id}/transition`, { data: { status } });
        await createdBody(moved, 200, `Moving the ticket to ${status}`);
      }
    }
    await use(project);
  },
});
