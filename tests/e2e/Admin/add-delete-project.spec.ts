import { Tag } from '@/config/tags';
import { test, unique } from '@/fixtures';
import { newProject } from '@test-data/project';

test(
  'Admin adds a project, then deletes it, and the other projects stay',
  { tag: [Tag.smoke, Tag.projects] },
  // `foreignProject` is a project of `ownWorkspace`, the admin's own here: the one that must stay.
  async ({ adminApp: app, foreignProject: kept }) => {
    const project = { ...newProject(), description: unique('description') };
    // `DEMO` is the project every new workspace has.
    const before = ['DEMO', kept.key];

    await test.step('Admin opens the Projects tab', async () => {
      await app.ticketsPage.open();
      await app.siteHeader.openProjects();
      await app.projectsPage.expectOpen();
      await app.projectsPage.expectProjects(before);
    });

    await test.step('Admin adds a project', async () => {
      await app.projectsPage.addProject(project);
    });

    await test.step('After a reload the new project is in the list', async () => {
      await app.projectsPage.reload();
      await app.projectsPage.expectProjects([...before, project.key]);
      await app.projectsPage.expectProject(project);
    });

    await test.step('Admin deletes the new project', async () => {
      await app.projectsPage.askToDelete(project.key);
      await app.projectsPage.confirmDeletion();
    });

    await test.step('After a reload only the deleted project is gone', async () => {
      await app.projectsPage.reload();
      await app.projectsPage.expectProjects(before);
      await app.projectsPage.expectNoProject(project.key);
    });
  },
);
