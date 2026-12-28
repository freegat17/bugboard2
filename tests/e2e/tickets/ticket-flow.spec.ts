import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { registration } from '@test-data/registration';

// The whole path in one session. The only browser test: its `test.step` names show which part broke.
test(
  'Admin registers, creates a ticket, closes it and sees it closed in the list',
  { tag: [Tag.smoke, Tag.auth] },
  async ({ app }) => {
    const account = registration({ name: unique('admin') });
    const title = unique('ticket');

    await test.step('Admin registers a new workspace', async () => {
      await app.registerPage.open();
      await app.registerPage.createWorkspace(account);
      await app.ticketsPage.expectOpen();
      await app.siteHeader.expectSignedInAs(account.name, 'admin');
    });

    await test.step('Admin creates a ticket', async () => {
      await app.ticketsPage.startNewTicket();
      await app.newTicketDialog.createTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Admin opens the ticket from the list', async () => {
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.openTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Admin moves the ticket to Closed', async () => {
      await app.ticketPage.startWork();
      await app.ticketPage.resolve();
      await app.ticketPage.close();
    });

    await test.step('The ticket is in the list as closed', async () => {
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.expectTicketStatus(title, 'Closed');
    });
  },
);
