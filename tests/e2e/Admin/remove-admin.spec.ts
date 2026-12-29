import { Tag } from '@/config/tags';
import { test } from '@/fixtures';

test(
  'Admin removes another admin, only that one is gone, adds them again and they log in with the same password',
  { tag: [Tag.smoke, Tag.users] },
  async ({ adminApp: app, app: visitor, ownWorkspace, twoAdmins: { removed, kept } }) => {
    const everyone = [ownWorkspace.owner.email, removed.email, kept.email];

    await test.step('Admin opens the Team tab and sees both other admins', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openTeam();
      await app.teamPage.expectOpen();
      await app.teamPage.expectMembers(everyone);
      await app.teamPage.expectAdmin(removed);
      await app.teamPage.expectAdmin(kept);
    });

    await test.step('Admin removes one of the admins', async () => {
      await app.teamPage.askToRemove(removed.name);
      await app.teamPage.confirmRemoval();
    });

    await test.step('After a reload only the removed admin is gone', async () => {
      await app.teamPage.reload();
      await app.teamPage.expectMembers([ownWorkspace.owner.email, kept.email]);
      await app.teamPage.expectNoMember(removed.email);
      await app.teamPage.expectAdmin(kept);
    });

    await test.step('Admin adds an admin with the same name, email and password', async () => {
      await app.teamPage.addAdmin(removed);
    });

    await test.step('After a reload the admin is in the list again', async () => {
      await app.teamPage.reload();
      await app.teamPage.expectMembers(everyone);
      await app.teamPage.expectAdmin(removed);
    });

    await test.step('The added admin logs in with the same email and password', async () => {
      await visitor.loginPage.open();
      await visitor.loginPage.logIn(removed);
      await visitor.ticketsPage.expectOpen();
      await visitor.siteHeader.expectSignedInAs(removed.name, 'admin');
    });
  },
);
