import type { APIResponse } from '@playwright/test';
import { newProject } from '@test-data/project';
import type { BaseClient } from '../api/base-client';
import type { Schemas } from './api.fixture';
import { test as base } from './users.fixture';

type FilledProject = { projectId: number; ticketId: number; commentId: number; reportId: number };

type ProjectsFixtures = {
  /** A project in the shared workspace. The test may delete it; otherwise it is deleted after. */
  project: Schemas['Project'];
  /**
   * `POST /projects` as given, by the shared admin unless another client is passed. Whatever it creates in
   * the shared workspace is deleted after the test, also when the test expected a refusal.
   */
  postProject: (data: unknown, client?: BaseClient) => Promise<APIResponse>;
  /** A project in `ownWorkspace`: for the shared accounts it belongs to another workspace. */
  foreignProject: Schemas['Project'];
  /** `project` with one ticket, a comment on it and a report about it. */
  filledProject: FilledProject;
};

async function createdBody<Body>(response: APIResponse, status: number, what: string): Promise<Body> {
  if (response.status() !== status) {
    throw new Error(`${what} answered ${response.status()}: ${await response.text()}`);
  }
  return (await response.json()) as Body;
}

async function removeProject(admin: BaseClient, id: number): Promise<void> {
  const deleted = await admin.send('DELETE', `/projects/${id}`);
  // 404: the test has deleted it already.
  if (![204, 404].includes(deleted.status())) {
    throw new Error(`Deleting the project answered ${deleted.status()}: ${await deleted.text()}`);
  }
}

export const test = base.extend<ProjectsFixtures>({
  project: async ({ adminApi }, use) => {
    const response = await adminApi.send('POST', '/projects', { data: newProject() });
    const project = await createdBody<Schemas['Project']>(response, 201, 'Creating the project');
    await use(project);
    await removeProject(adminApi, project.id);
  },
  postProject: async ({ adminApi }, use) => {
    const created: number[] = [];

    await use(async (data, client = adminApi) => {
      const response = await client.send('POST', '/projects', { data });
      if (response.status() === 201) {
        const { id }: Schemas['Project'] = await response.json();
        created.push(id);
      }
      return response;
    });

    for (const id of created) await removeProject(adminApi, id);
  },
  foreignProject: async ({ ownWorkspace }, use) => {
    const response = await ownWorkspace.admin.send('POST', '/projects', { data: newProject() });
    await use(await createdBody<Schemas['Project']>(response, 201, 'Creating the project'));
  },
  filledProject: async ({ adminApi, project }, use) => {
    const ticket = await createdBody<Schemas['Ticket']>(
      await adminApi.send('POST', '/tickets', { data: { projectId: project.id, title: 'qa-pw ticket' } }),
      201,
      'Creating the ticket',
    );
    const comment = await createdBody<Schemas['Comment']>(
      await adminApi.send('POST', `/tickets/${ticket.id}/comments`, { data: { body: 'qa-pw comment' } }),
      201,
      'Creating the comment',
    );
    const report = await createdBody<Schemas['Report']>(
      await adminApi.send('POST', '/reports', { data: { projectId: project.id } }),
      202,
      'Creating the report',
    );

    await use({ projectId: project.id, ticketId: ticket.id, commentId: comment.id, reportId: report.id });
  },
});
