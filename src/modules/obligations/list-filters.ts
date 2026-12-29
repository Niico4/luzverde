export type ObligationsView = 'all' | 'credits' | 'accounts';

export interface ObligationsListParams {
  view: ObligationsView;
  status: string;
  direction: string;
  sort: 'asc' | 'desc';
  search: string;
  page: number;
}

export const OBLIGATIONS_PAGE_SIZE = 25;

export function parseObligationsParams(
  query: Record<string, string | string[] | undefined>,
): ObligationsListParams {
  const view =
    query.view === 'credits' || query.view === 'accounts' ? query.view : 'all';
  const statuses = {
    all: ['all', 'overdue', 'today', 'upcoming'],
    credits: ['all', 'active', 'completed', 'liquidated'],
    accounts: ['all', 'pending', 'overdue', 'rescheduled', 'paid'],
  };
  const directions = {
    all: ['all', 'OUTFLOW', 'INFLOW'],
    credits: ['all'],
    accounts: ['all', 'ACCOUNT_PAYABLE', 'ACCOUNT_RECEIVABLE'],
  };
  const rawPage = query.page;
  const parsedPage =
    typeof rawPage === 'string' && /^[1-9]\d*$/.test(rawPage)
      ? Number(rawPage)
      : 1;
  const page =
    Number.isSafeInteger(parsedPage) &&
    parsedPage <= Math.floor(2147483647 / OBLIGATIONS_PAGE_SIZE)
      ? parsedPage
      : 1;
  return {
    view,
    status:
      typeof query.status === 'string' && statuses[view].includes(query.status)
        ? query.status
        : 'all',
    direction:
      typeof query.direction === 'string' &&
      directions[view].includes(query.direction)
        ? query.direction
        : 'all',
    sort: view === 'all' && query.sort === 'desc' ? 'desc' : 'asc',
    search:
      view === 'accounts' && typeof query.search === 'string'
        ? query.search.trim().slice(0, 120)
        : '',
    page,
  };
}

export function obligationsHref(
  params: ObligationsListParams,
  id?: string,
  kind?: 'credit' | 'account',
): string {
  const query = new URLSearchParams();
  if (params.view !== 'all' || id) query.set('view', params.view);
  if (params.status !== 'all') query.set('status', params.status);
  if (params.direction !== 'all') query.set('direction', params.direction);
  if (params.sort !== 'asc') query.set('sort', params.sort);
  if (params.search) query.set('search', params.search);
  if (params.page > 1) query.set('page', String(params.page));
  const path = id
    ? `/${kind === 'credit' ? 'credits' : 'accounts'}/${id}`
    : '/obligations';
  return query.size ? `${path}?${query}` : path;
}

export function switchObligationsView(
  view: ObligationsView,
): ObligationsListParams {
  return {
    view,
    status: 'all',
    direction: 'all',
    sort: 'asc',
    search: '',
    page: 1,
  };
}
