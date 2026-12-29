import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';

// No two counts are equal, so a report that puts a count in the wrong row cannot pass.
const TICKETS = { Open: 1, 'In progress': 2, Resolved: 3, Closed: 4 } as const;
const STATUSES = ['Open', 'In progress', 'Resolved', 'Closed'] as const;

test(
  'Admin creates tickets in every status and the project report counts each status',
  { tag: [Tag.smoke, Tag.reports] },
  // `foreignProject` is a new, empty project of `ownWorkspace`, the admin's own here.
  async ({ adminApp: app, foreignProject: project }) => {
    // Ten tickets and twenty status changes through the screen: longer than the default limit by design.
    test.setTimeout(90_000);

    await test.step('Admin opens the Tickets tab', async () => {
      await app.ticketsPage.open();
    });

    for (const status of STATUSES) {
      await test.step(`Admin creates ${TICKETS[status]} ticket(s) and leaves them ${status}`, async () => {
        for (let number = 1; number <= TICKETS[status]; number += 1) {
          const title = unique('ticket');
          await app.ticketsPage.startNewTicket();
          await app.newTicketDialog.createTicketIn(project, title);
          await app.ticketPage.expectTicket(title, 'Open', project.key);
          await app.ticketPage.moveFromOpenTo(status);
          await app.ticketPage.goBackToTickets();
          await app.ticketsPage.expectOpen();
        }
      });
    }

    await test.step('Admin builds the report of the project', async () => {
      await app.siteHeader.openReports();
      await app.reportsPage.expectOpen();
      await app.reportsPage.buildReport(project);
    });

    await test.step('The report counts every status', async () => {
      await app.reportsPage.expectCounts(TICKETS);
    });
  },
);
