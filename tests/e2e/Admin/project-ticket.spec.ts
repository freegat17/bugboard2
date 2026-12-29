import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { newProject } from '@test-data/project';

test(
  'Admin adds a project, creates a ticket for it and sees the ticket in the list under that project',
  { tag: [Tag.smoke, Tag.projects, Tag.tickets] },
  async ({ adminApp: app }) => {
    const project = { ...newProject(), description: unique('description') };
    const title = unique('ticket');

    await test.step('Admin opens the Projects tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openProjects();
      await app.projectsPage.expectOpen();
    });

    await test.step('Admin adds a project', async () => {
      await app.projectsPage.addProject(project);
    });

    await test.step('After a reload the new project is in the list', async () => {
      await app.projectsPage.reload();
      await app.projectsPage.expectProject(project);
    });

    await test.step('Admin creates a ticket for the new project', async () => {
      await app.siteHeader.openTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.startNewTicket();
      await app.newTicketDialog.createTicketIn(project, title);
      await app.ticketPage.expectTicket(title, 'Open', project.key);
    });

    await test.step('After a reload the ticket is in the list under the new project', async () => {
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.reload();
      await app.ticketsPage.expectTicketProject(title, project.key);
      await app.ticketsPage.expectTicketStatus(title, 'Open');
    });
  },
);
