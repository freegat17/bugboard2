import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { newTester } from '@test-data/user';

test(
  'Admin adds a tester on the Team page and sees them after a reload, with a Remove button',
  { tag: [Tag.smoke, Tag.users] },
  async ({ adminApp: app }) => {
    const tester = newTester({ name: unique('tester') });

    await test.step('Admin opens the Team tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openTeam();
      await app.teamPage.expectOpen();
    });

    await test.step('Admin adds a tester', async () => {
      await app.teamPage.addTester(tester);
    });

    await test.step('Admin reloads the page', async () => {
      await app.teamPage.reload();
    });

    await test.step('The tester is in the list and can be removed', async () => {
      await app.teamPage.expectTester(tester);
    });
  },
);
