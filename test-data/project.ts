import type { Body } from '@/fixtures';
import { projectKey } from '@/utils/project-key';
import { unique } from '@/utils/unique';

/** Body of `POST /projects`: every call gives a new key and name. */
export function newProject(fields: Partial<Body<'/projects', 'post'>> = {}): Body<'/projects', 'post'> {
  return { key: projectKey(), name: unique('project'), ...fields };
}
