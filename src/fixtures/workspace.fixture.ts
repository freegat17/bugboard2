import type { APIResponse } from '@playwright/test';
import { newProject } from '@test-data/project';
import type { BaseClient } from '../api/base-client';
import type { Schemas } from './api.fixture';
import { test as base } from './tickets.fixture';

type FilledWorkspace = {
  /** What a new workspace holds, read before anything was added. */
  initial: { projects: Schemas['Project'][]; tickets: Schemas['Ticket'][] };
  tester: BaseClient;
  projectId: number;
  reportId: number;
};

type WorkspaceFixtures = {
  /** `ownWorkspace` with a tester, a project, a ticket and a report added. */
  filledWorkspace: FilledWorkspace;
  /** `ownWorkspace` with two more projects: 1 open ticket in one, 2 in the other. `demo` is read before that. */
  workspaceWithNewTickets: { demo: Schemas['TicketList']; added: number };
};

async function body<Body>(response: APIResponse, status: number, what: string): Promise<Body> {
  if (response.status() !== status) {
    throw new Error(`${what} answered ${response.status()}: ${await response.text()}`);
  }
  return (await response.json()) as Body;
}

export const test = base.extend<WorkspaceFixtures>({
  workspaceWithNewTickets: async ({ ownWorkspace }, use) => {
    const { admin } = ownWorkspace;
    const demo = await body<Schemas['TicketList']>(
      await admin.send('GET', '/tickets?limit=100'),
      200,
      'Reading tickets',
    );
    const perProject = [1, 2];
    for (const count of perProject) {
      const project = await body<Schemas['Project']>(
        await admin.send('POST', '/projects', { data: newProject() }),
        201,
        'Creating the project',
      );
      for (let number = 0; number < count; number++) {
        await body(
          await admin.send('POST', '/tickets', { data: { projectId: project.id, title: 'qa-pw ticket' } }),
          201,
          'Creating the ticket',
        );
      }
    }
    await use({ demo, added: 3 });
  },
  filledWorkspace: async ({ ownWorkspace }, use) => {
    const { admin } = ownWorkspace;
    const projects = await body<Schemas['Project'][]>(await admin.send('GET', '/projects'), 200, 'Reading projects');
    const { items } = await body<Schemas['TicketList']>(
      await admin.send('GET', '/tickets?limit=100'),
      200,
      'Reading tickets',
    );
    const tester = await ownWorkspace.logIn(await ownWorkspace.addUser());
    const project = await body<Schemas['Project']>(
      await admin.send('POST', '/projects', { data: newProject() }),
      201,
      'Creating the project',
    );
    await body(
      await admin.send('POST', '/tickets', { data: { projectId: project.id, title: 'qa-pw ticket' } }),
      201,
      'Creating the ticket',
    );
    const report = await body<Schemas['Report']>(
      await admin.send('POST', '/reports', { data: {} }),
      202,
      'Creating the report',
    );
    await use({ initial: { projects, tickets: items }, tester, projectId: project.id, reportId: report.id });
  },
});
