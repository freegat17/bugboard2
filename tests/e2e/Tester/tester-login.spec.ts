import { Tag } from '@/config/tags';
import { test } from '@/fixtures';

test(
  'Tester logs in and lands on the ticket list, signed in as tester',
  { tag: [Tag.smoke, Tag.auth] },
  async ({ app, testerAccount: tester }) => {
    await test.step('Tester opens the login page', async () => {
      await app.loginPage.open();
    });

    await test.step('Tester enters email and password and logs in', async () => {
      await app.loginPage.logIn(tester);
    });

    await test.step('The ticket list opens with the tester signed in', async () => {
      await app.ticketsPage.expectOpen();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });
  },
);
