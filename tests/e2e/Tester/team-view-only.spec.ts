import { Tag } from '@/config/tags';
import { test } from '@/fixtures';

test(
  'Tester sees the team list and has nothing to add, edit or remove with',
  { tag: [Tag.smoke, Tag.users] },
  async ({ testerApp: app, ownWorkspace, ownTester: tester, ownColleague: colleague }) => {
    const admin = ownWorkspace.owner;

    await test.step('Tester opens the Tickets tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });

    await test.step('Tester opens the Team tab and sees everyone in the workspace', async () => {
      await app.siteHeader.openTeam();
      await app.teamPage.expectOpen();
      await app.teamPage.expectMembers([admin.email, tester.email, colleague.email]);
      await app.teamPage.expectReadOnlyRow({ name: admin.name, email: admin.email, role: 'admin' });
      await app.teamPage.expectReadOnlyRow({ name: `${tester.name} (you)`, email: tester.email, role: 'tester' });
      await app.teamPage.expectReadOnlyRow({ name: colleague.name, email: colleague.email, role: 'tester' });
    });

    await test.step('The page has no button and no field', async () => {
      await app.teamPage.expectNoControls();
    });

    await test.step('The page says that only an admin can change the team', async () => {
      await app.teamPage.expectAdminOnlyNote();
    });
  },
);
