import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { newTester } from '@test-data/user';

test(
  'Admin adds another admin on the Team page and sees them after a reload, with a Remove button',
  { tag: [Tag.smoke, Tag.users] },
  async ({ adminApp: app }) => {
    // `newTester` builds any body of `POST /users`; here the role and the names are an admin's.
    const admin = newTester({ role: 'admin', name: unique('admin'), email: `${unique('admin')}@example.test` });

    await test.step('Admin opens the Team tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openTeam();
      await app.teamPage.expectOpen();
    });

    await test.step('Admin adds another admin', async () => {
      await app.teamPage.addAdmin(admin);
    });

    await test.step('Admin reloads the page', async () => {
      await app.teamPage.reload();
    });

    await test.step('The new admin is in the list and can be removed', async () => {
      await app.teamPage.expectAdmin(admin);
    });
  },
);
