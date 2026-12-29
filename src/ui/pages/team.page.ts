import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';

/** Copy the team page shows. */
export const TEAM_COPY = {
  memberAdded: 'Member added',
  memberRemoved: 'Member removed',
  adminOnly: 'Only an admin can add or remove members.',
  removalQuestion: (name: string) => `Remove ${name} from the workspace?`,
} as const;

type Member = { name: string; email: string; password: string };

/** `#/team`: the users of the workspace and the form that adds one. */
export class TeamPage {
  constructor(readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Team', exact: true });
  }

  get addMemberForm(): Locator {
    return this.page.getByRole('form', { name: 'Add member' });
  }

  get nameInput(): Locator {
    return this.addMemberForm.getByLabel('Name', { exact: true });
  }

  get emailInput(): Locator {
    return this.addMemberForm.getByLabel('Email', { exact: true });
  }

  get passwordInput(): Locator {
    return this.addMemberForm.getByLabel('Password', { exact: true });
  }

  get roleSelect(): Locator {
    return this.addMemberForm.getByRole('combobox', { name: 'Role', exact: true });
  }

  get addMemberButton(): Locator {
    return this.addMemberForm.getByRole('button', { name: 'Add member', exact: true });
  }

  /**
   * The short message with exactly this text. Messages stack and stay for about 4 seconds, so before an
   * action its message is waited out: an older one must not answer for the new action.
   */
  toast(text: string): Locator {
    return this.page.getByRole('status').and(this.page.getByText(text, { exact: true }));
  }

  /** The window that asks before a user is removed. It belongs to the page, not to the browser. */
  get confirmation(): Locator {
    return this.page.getByRole('dialog', { name: 'Confirmation' });
  }

  get table(): Locator {
    return this.page.getByRole('table', { name: 'Team members' });
  }

  get rows(): Locator {
    return this.table.getByRole('row');
  }

  /** The row of one user, found by the email. */
  row(email: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('cell', { name: email, exact: true }) });
  }

  /**
   * Everything on the page a user could change something with. By tag, so a control with no role or name
   * is counted too.
   */
  get controls(): Locator {
    return this.page
      .getByRole('main')
      .locator('a[href], button, input, select, textarea, [contenteditable], [role="button"]');
  }

  @step
  async expectOpen(): Promise<void> {
    await expect(this.page).toHaveURL(/#\/team$/);
    await expect(this.heading).toBeVisible();
  }

  /** Fills in the form with the role `Tester` and adds the user. Returns once the page confirms it. */
  @step
  async addTester(tester: Member): Promise<void> {
    await this.addMember(tester, 'Tester');
  }

  /** The same with the role `Admin`. */
  @step
  async addAdmin(admin: Member): Promise<void> {
    await this.addMember(admin, 'Admin');
  }

  private async addMember(member: Member, role: 'Tester' | 'Admin'): Promise<void> {
    await this.nameInput.fill(member.name);
    await this.emailInput.fill(member.email);
    await this.passwordInput.fill(member.password);
    await this.roleSelect.selectOption({ label: role });
    await expect(this.toast(TEAM_COPY.memberAdded)).toHaveCount(0, { timeout: 10_000 });
    await this.addMemberButton.click();
    await expect(this.toast(TEAM_COPY.memberAdded)).toBeVisible();
  }

  /** Loads the page again, so what it shows next comes from the server. */
  @step
  async reload(): Promise<void> {
    await this.page.reload();
    await this.expectOpen();
  }

  /** Presses `Remove` in the user's row. Returns once the page asks about this very user. */
  @step
  async askToRemove(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Remove ${name}`, exact: true }).click();
    await expect(this.confirmation.getByText(TEAM_COPY.removalQuestion(name), { exact: true })).toBeVisible();
  }

  @step
  async cancelRemoval(): Promise<void> {
    await this.confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(this.confirmation).toBeHidden();
  }

  /** Returns once the page confirms the removal. */
  @step
  async confirmRemoval(): Promise<void> {
    await expect(this.toast(TEAM_COPY.memberRemoved)).toHaveCount(0, { timeout: 10_000 });
    await this.confirmation.getByRole('button', { name: 'Remove member', exact: true }).click();
    await expect(this.toast(TEAM_COPY.memberRemoved)).toBeVisible();
  }

  /** The list holds the users with these emails and nobody else. */
  @step
  async expectMembers(emails: string[]): Promise<void> {
    // One row more: the header.
    await expect(this.rows).toHaveCount(emails.length + 1);
    for (const email of emails) await expect(this.row(email)).toBeVisible();
  }

  /** Call after `expectMembers`: a list that is still loading has nobody in it. */
  @step
  async expectNoMember(email: string): Promise<void> {
    await expect(this.row(email)).toHaveCount(0);
  }

  /** The user's row reads exactly this, and its last cell, the one for actions, is empty. */
  @step
  async expectReadOnlyRow(member: { name: string; email: string; role: 'admin' | 'tester' }): Promise<void> {
    await expect(this.row(member.email).getByRole('cell')).toHaveText([member.name, member.email, member.role, '']);
  }

  /** Nothing to add, edit or remove with. Call after the list has loaded. */
  @step
  async expectNoControls(): Promise<void> {
    // The table inside `main` first: without it, a page that no longer keeps its content in `main` would
    // have nothing to count and pass.
    await expect(this.page.getByRole('main').getByRole('table', { name: 'Team members' })).toBeVisible();
    await expect(this.controls).toHaveCount(0);
  }

  @step
  async expectAdminOnlyNote(): Promise<void> {
    await expect(this.page.getByText(TEAM_COPY.adminOnly, { exact: true })).toBeVisible();
  }

  /** The tester is in the list, with a `Remove` button in the same row. */
  @step
  async expectTester(tester: Member): Promise<void> {
    await this.expectListed(tester, 'tester');
  }

  /** Another admin is in the list, with a `Remove` button: only the signed-in admin's own row has none. */
  @step
  async expectAdmin(admin: Member): Promise<void> {
    await this.expectListed(admin, 'admin');
  }

  private async expectListed(member: Member, role: 'tester' | 'admin'): Promise<void> {
    const row = this.row(member.email);
    await expect(row.getByRole('cell', { name: member.name, exact: true })).toBeVisible();
    await expect(row.getByRole('cell', { name: role, exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: `Remove ${member.name}`, exact: true })).toBeVisible();
  }
}
