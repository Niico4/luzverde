import { expect, it } from 'vitest';

import {
  accountHistoryLastPage,
  parseAccountHistoryPage,
} from './history-pagination';

it.each([undefined, ['2', '3'], '', '0', '-1', '1.5', '1e3', '9999999999999'])(
  'uses the first page for invalid input %j',
  (value) => expect(parseAccountHistoryPage(value)).toBe(1),
);

it('accepts a valid page and accounts for the final partial page', () => {
  expect(parseAccountHistoryPage('41')).toBe(41);
  expect(accountHistoryLastPage(0)).toBe(1);
  expect(accountHistoryLastPage(1000)).toBe(40);
  expect(accountHistoryLastPage(1001)).toBe(41);
});
