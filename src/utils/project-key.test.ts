import { expect, test } from '@playwright/test';
import { projectKey } from './project-key';

test('a project key has 6 capital letters by default', () => {
  expect(projectKey()).toMatch(/^[A-Z]{6}$/);
});

test('a project key has the asked length', () => {
  expect(projectKey(2)).toMatch(/^[A-Z]{2}$/);
});

test('project keys differ', () => {
  expect(new Set(Array.from({ length: 50 }, () => projectKey())).size).toBeGreaterThan(45);
});
