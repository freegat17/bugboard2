import { randomUUID } from 'node:crypto';
import type { Body } from '@/fixtures';
import { unique } from '@/utils/unique';

/** Body of `POST /users`: a new tester. Every call gives a new email and password. */
export function newTester(fields: Partial<Body<'/users', 'post'>> = {}): Body<'/users', 'post'> {
  return {
    email: `${unique('tester')}@example.test`,
    password: randomUUID(),
    name: 'QA tester (autotests)',
    role: 'tester',
    ...fields,
  };
}
