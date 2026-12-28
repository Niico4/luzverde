import { expect, it } from 'vitest';

import { accountRowSchema, creditRowSchema } from '../read-contracts';

it.each([
  ['credit', creditRowSchema.shape.edit_revision],
  ['account', accountRowSchema.shape.edit_revision],
])('%s revision stays decimal text across the read contract', (_, revision) => {
  expect(revision.parse('9007199254740993')).toBe('9007199254740993');
  expect(revision.safeParse(9007199254740993n).success).toBe(false);
});
