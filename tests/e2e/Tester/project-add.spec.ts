import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { newProject } from '@test-data/project';

test(
  'Tester adds a project, cannot delete it, and can choose it for a report',
  { tag: [Tag.smoke, Tag.projects] },
  async ({ testerApp: app, ownTester: tester }) => {
    const project = { ...newProject(), description: unique('description') };

    await test.step('Tester opens the Tickets tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.expectSignedInAs(tester.name, 'tester');
    });

    await test.step('Tester adds a project on the Projects tab', async () => {
      await app.siteHeader.openProjects();
      await app.projectsPage.expectOpen();
      await app.projectsPage.addProject(project);
    });

    await test.step('After a reload the new project is in the list', async () => {
      await app.projectsPage.reload();
      await app.projectsPage.expectListed(project);
    });

    await test.step('Tester has no way to delete a project', async () => {
      await app.projectsPage.expectNoDeleteButtons();
    });

    await test.step('The Reports tab offers the new project', async () => {
      await app.siteHeader.openReports();
      await app.reportsPage.expectOpen();
      await app.reportsPage.expectScopeOffers(project);
    });
  },
);
