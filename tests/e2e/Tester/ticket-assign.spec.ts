import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';

test(
  'Tester assigns a ticket to the admin, then to another tester, and the new assignee stays',
  { tag: [Tag.smoke, Tag.tickets] },
  async ({ testerApp: app, ownWorkspace, ownTester: tester, ownColleague: colleague }) => {
    const admin = ownWorkspace.owner;
    const title = unique('ticket');

    await test.step('Tester opens the Tickets tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });

    await test.step('Tester creates a ticket, assigned to nobody', async () => {
      await app.ticketsPage.startNewTicket();
      await app.newTicketDialog.createTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
      await app.ticketPage.expectAssignee('Unassigned');
    });

    await test.step('Tester assigns the ticket to the admin', async () => {
      await app.ticketPage.assignTo(admin.name);
      await app.ticketPage.reload();
      await app.ticketPage.expectAssignee(admin.name);
    });

    await test.step('Tester reassigns the ticket to another tester', async () => {
      await app.ticketPage.assignTo(colleague.name);
      await app.ticketPage.reload();
      await app.ticketPage.expectAssignee(colleague.name);
    });

    await test.step('The list shows the new assignee', async () => {
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.expectTicketAssignee(title, colleague.name);
    });
  },
);
