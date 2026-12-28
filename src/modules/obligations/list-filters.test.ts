import { expect, it } from 'vitest';

import {
  obligationsHref,
  parseObligationsParams,
  switchObligationsView,
} from './list-filters';

it('keeps only filters compatible with the selected view', () => {
  expect(
    parseObligationsParams({
      view: 'credits',
      status: 'overdue',
      direction: 'INFLOW',
      sort: 'desc',
      search: 'test',
      page: '2',
    }),
  ).toEqual({
    view: 'credits',
    status: 'all',
    direction: 'all',
    sort: 'asc',
    search: '',
    page: 2,
  });
  expect(switchObligationsView('accounts')).toEqual({
    view: 'accounts',
    status: 'all',
    direction: 'all',
    sort: 'asc',
    search: '',
    page: 1,
  });
});

it('constructs safe detail and pagination URLs', () => {
  const filters = parseObligationsParams({
    view: 'accounts',
    status: 'overdue',
    direction: 'ACCOUNT_RECEIVABLE',
    search: '100%_ñ',
    page: '3',
  });
  expect(obligationsHref(filters)).toBe(
    '/obligations?view=accounts&status=overdue&direction=ACCOUNT_RECEIVABLE&search=100%25_%C3%B1&page=3',
  );
  expect(obligationsHref(filters, 'id', 'account')).toBe(
    '/accounts/id?view=accounts&status=overdue&direction=ACCOUNT_RECEIVABLE&search=100%25_%C3%B1&page=3',
  );
  expect(obligationsHref(switchObligationsView('all'), 'id', 'credit')).toBe(
    '/credits/id?view=all',
  );
});

it.each(['0', '-1', '1.1', '85899347', '999999999999999999999'])(
  'rejects invalid URL page %s',
  (page) => {
    expect(parseObligationsParams({ page }).page).toBe(1);
  },
);
