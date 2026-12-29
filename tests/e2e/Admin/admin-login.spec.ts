import { Tag } from '@/config/tags';
import { test } from '@/fixtures';

test(
  'Admin logs in and lands on the ticket list, signed in as admin',
  { tag: [Tag.smoke, Tag.auth] },
  async ({ app, registeredAccount }) => {
    await test.step('Admin opens the login page', async () => {
      await app.loginPage.open();
    });

    await test.step('Admin enters email and password and logs in', async () => {
      await app.loginPage.logIn(registeredAccount);
    });

    await test.step('The ticket list opens with the admin signed in', async () => {
      await app.ticketsPage.expectOpen();
      await app.siteHeader.expectSignedInAs(registeredAccount.name, 'admin');
    });
  },
);
