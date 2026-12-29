import { expect, it } from 'vitest';

import { incomeFilters, incomeHref, incomePage } from './filters';

it('preserves filters and page in detail and list links', () => {
  expect(incomeHref('pending', 'recurring', undefined, 2)).toBe(
    '/incomes?type=recurring&state=pending&page=2',
  );
  expect(incomeHref('pending', 'recurring', 'income-id', 2)).toBe(
    '/incomes/income-id?type=recurring&state=pending&page=2',
  );
  expect(incomeHref('all', 'all', undefined, 1)).toBe('/incomes');
});

it.each([
  undefined,
  '',
  '0',
  '-1',
  '2.5',
  '9999999999999999',
  ['2'],
  '85899347',
])('normalizes invalid page %s', (value) => {
  expect(incomePage(value)).toBe(1);
});

it('normalizes filters without carrying page into a changed filter', () => {
  const { state, type } = incomeFilters({
    state: 'pending',
    type: 'recurring',
    page: '3',
  });
  expect(incomeHref('received', type)).toBe(
    '/incomes?type=recurring&state=received',
  );
  expect(incomeHref(state, 'single')).toBe(
    '/incomes?type=single&state=pending',
  );
  expect(incomePage('85899345')).toBe(85899345);
});
