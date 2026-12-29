import { Tag } from '@/config/tags';
import { test } from '@/fixtures';

test(
  'Admin cancels the removal of a tester, then removes them, and only that tester is gone',
  { tag: [Tag.smoke, Tag.users] },
  async ({ adminApp: app, ownWorkspace, twoTesters: { removed, kept } }) => {
    const everyone = [ownWorkspace.owner.email, removed.email, kept.email];

    await test.step('Admin opens the Team tab and sees both testers', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openTeam();
      await app.teamPage.expectOpen();
      await app.teamPage.expectMembers(everyone);
      await app.teamPage.expectTester(removed);
      await app.teamPage.expectTester(kept);
    });

    await test.step('Admin presses Remove and then Cancel', async () => {
      await app.teamPage.askToRemove(removed.name);
      await app.teamPage.cancelRemoval();
    });

    await test.step('After a reload nobody is gone', async () => {
      await app.teamPage.reload();
      await app.teamPage.expectMembers(everyone);
    });

    await test.step('Admin presses Remove again and confirms', async () => {
      await app.teamPage.askToRemove(removed.name);
      await app.teamPage.confirmRemoval();
    });

    await test.step('After a reload only the removed tester is gone', async () => {
      await app.teamPage.reload();
      await app.teamPage.expectMembers([ownWorkspace.owner.email, kept.email]);
      await app.teamPage.expectNoMember(removed.email);
      await app.teamPage.expectTester(kept);
    });
  },
);
