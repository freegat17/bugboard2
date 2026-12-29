import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';

/** Copy the projects page shows. */
export const PROJECTS_COPY = {
  added: 'Project added',
  deleted: 'Project deleted',
  deletionQuestion: (key: string) => `Delete project ${key} with all its tickets?`,
} as const;

type Project = { key: string; name: string; description: string };

/** `#/projects`: the projects of the workspace and the form that adds one. */
export class ProjectsPage {
  constructor(readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Projects', exact: true });
  }

  get keyInput(): Locator {
    return this.page.getByLabel('Key', { exact: true });
  }

  get nameInput(): Locator {
    return this.page.getByLabel('Name', { exact: true });
  }

  get descriptionInput(): Locator {
    return this.page.getByLabel('Description', { exact: true });
  }

  get addProjectButton(): Locator {
    return this.page.getByRole('button', { name: 'Add project', exact: true });
  }

  /** The window that asks before a project is deleted. It belongs to the page, not to the browser. */
  get confirmation(): Locator {
    return this.page.getByRole('dialog', { name: 'Confirmation' });
  }

  /**
   * The short message with exactly this text. Messages stack and stay for about 4 seconds, so before an
   * action its message is waited out: an older one must not answer for the new action.
   */
  toast(text: string): Locator {
    return this.page.getByRole('status').and(this.page.getByText(text, { exact: true }));
  }

  get rows(): Locator {
    return this.page.getByRole('table').getByRole('row');
  }

  /** The row of one project, found by its key. */
  row(key: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('cell', { name: key, exact: true }) });
  }

  /** The `Delete` buttons of all projects. */
  get deleteButtons(): Locator {
    return this.page.getByRole('button', { name: /^Delete project / });
  }

  @step
  async expectOpen(): Promise<void> {
    await expect(this.page).toHaveURL(/#\/projects$/);
    await expect(this.heading).toBeVisible();
  }

  /** Fills in the form and adds the project. Returns once the page confirms it. */
  @step
  async addProject(project: Project): Promise<void> {
    await this.keyInput.fill(project.key);
    await this.nameInput.fill(project.name);
    await this.descriptionInput.fill(project.description);
    await expect(this.toast(PROJECTS_COPY.added)).toHaveCount(0, { timeout: 10_000 });
    await this.addProjectButton.click();
    await expect(this.toast(PROJECTS_COPY.added)).toBeVisible();
  }

  /** Loads the page again, so what it shows next comes from the server. */
  @step
  async reload(): Promise<void> {
    await this.page.reload();
    await this.expectOpen();
  }

  /** Presses `Delete` in the project's row. Returns once the page asks about this very project. */
  @step
  async askToDelete(key: string): Promise<void> {
    await this.page.getByRole('button', { name: `Delete project ${key}`, exact: true }).click();
    await expect(this.confirmation.getByText(PROJECTS_COPY.deletionQuestion(key), { exact: true })).toBeVisible();
  }

  /** Returns once the page confirms the deletion. */
  @step
  async confirmDeletion(): Promise<void> {
    await expect(this.toast(PROJECTS_COPY.deleted)).toHaveCount(0, { timeout: 10_000 });
    await this.confirmation.getByRole('button', { name: 'Delete project', exact: true }).click();
    await expect(this.toast(PROJECTS_COPY.deleted)).toBeVisible();
  }

  /** The list holds the projects with these keys and nothing else. */
  @step
  async expectProjects(keys: string[]): Promise<void> {
    // One row more: the header.
    await expect(this.rows).toHaveCount(keys.length + 1);
    for (const key of keys) await expect(this.row(key)).toBeVisible();
  }

  /** Call after `expectProjects`: a list that is still loading has nothing in it. */
  @step
  async expectNoProject(key: string): Promise<void> {
    await expect(this.row(key)).toHaveCount(0);
  }

  /** The project's row shows its name and description. */
  @step
  async expectListed(project: Project): Promise<void> {
    const row = this.row(project.key);
    await expect(row.getByRole('cell', { name: project.name, exact: true })).toBeVisible();
    await expect(row.getByRole('cell', { name: project.description, exact: true })).toBeVisible();
  }

  /** No project has a `Delete` button: what a tester sees. Call after the list has loaded. */
  @step
  async expectNoDeleteButtons(): Promise<void> {
    await expect(this.deleteButtons).toHaveCount(0);
  }

  /** The project's row shows its name and description, with a `Delete` button. */
  @step
  async expectProject(project: Project): Promise<void> {
    const row = this.row(project.key);
    await expect(row.getByRole('cell', { name: project.name, exact: true })).toBeVisible();
    await expect(row.getByRole('cell', { name: project.description, exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: `Delete project ${project.key}`, exact: true })).toBeVisible();
  }
}
