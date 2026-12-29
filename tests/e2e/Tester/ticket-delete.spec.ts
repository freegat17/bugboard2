import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';

/** The tickets every new workspace starts with. */
const DEMO_TICKETS = 3;

test(
  'Tester cancels the deletion of a ticket, then deletes it, and it is gone from the list',
  { tag: [Tag.smoke, Tag.tickets] },
  async ({ testerApp: app, ownTester: tester }) => {
    const title = unique('ticket');

    await test.step('Tester opens the Tickets tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });

    await test.step('Tester creates a ticket and opens it from the list', async () => {
      await app.ticketsPage.startNewTicket();
      await app.newTicketDialog.createTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
      await app.ticketPage.goBackToTickets();
      await app.ticketsPage.expectOpen();
      await app.ticketsPage.openTicket(title);
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Tester presses Delete and then Cancel', async () => {
      await app.ticketPage.askToDelete();
      await app.ticketPage.cancelDeletion();
    });

    await test.step('After a reload the ticket is still there', async () => {
      await app.ticketPage.reload();
      await app.ticketPage.expectTicket(title, 'Open');
    });

    await test.step('Tester presses Delete again and confirms', async () => {
      await app.ticketPage.askToDelete();
      await app.ticketPage.confirmDeletion();
      await app.ticketsPage.expectOpen();
    });

    await test.step('After a reload the deleted ticket is not in the list', async () => {
      await app.ticketsPage.reload();
      await app.ticketsPage.expectWithout(title, DEMO_TICKETS);
    });
  },
);
