import { z } from 'zod';

/** `400` for a body the server cannot read. The API description does not list it, so it is described here. */
export const BadRequestError = z.strictObject({
  code: z.literal('BAD_REQUEST'),
  message: z.string().min(1),
});
