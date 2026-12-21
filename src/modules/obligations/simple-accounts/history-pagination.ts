export const ACCOUNT_HISTORY_PAGE_SIZE = 25;

export function parseAccountHistoryPage(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return 1;

  const page = Number(value);
  return page <= Math.floor(2147483647 / ACCOUNT_HISTORY_PAGE_SIZE) ? page : 1;
}

export function accountHistoryLastPage(total: number) {
  return Math.max(1, Math.ceil(total / ACCOUNT_HISTORY_PAGE_SIZE));
}
