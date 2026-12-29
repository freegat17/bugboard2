import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';

test(
  'Tester logs in, creates a ticket, resolves it and still sees it Resolved after a reload',
  { tag: [Tag.smoke, Tag.auth, Tag.tickets] },
  async ({ app, testerAccount: tester }) => {
    const title = unique('ticket');

    await test.step('Tester logs in', async () => {
      await app.loginPage.open();
      await app.loginPage.logIn(tester);
      await app.ticketsPage.expectOpen();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });

    await test.step('Tester creates a ticket', async () => {
      await app.ticketsPage.startNewTicket();
      await app.newTicketDialog.createTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Tester opens the ticket from the list', async () => {
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.openTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Tester moves the ticket to Resolved', async () => {
      await app.ticketPage.startWork();
      await app.ticketPage.resolve();
    });

    await test.step('After a reload the ticket is still Resolved, and the tester cannot close it', async () => {
      await app.ticketPage.reload();
      await app.ticketPage.expectTicket(title, 'Resolved');
      await app.ticketPage.expectResolvedWithoutClose();
    });
  },
);
