export const incomeStates = [
  {
    key: 'all',
    label: 'Todos',
  },
  {
    key: 'pending',
    label: 'Por recibir',
  },
  {
    key: 'received',
    label: 'Recibidos',
  },
] as const;

export const incomeTypes = [
  {
    key: 'all',
    label: 'Todo',
  },
  {
    key: 'single',
    label: 'Únicos',
  },
  {
    key: 'recurring',
    label: 'Recurrentes',
  },
] as const;

export type IncomeStateFilter = (typeof incomeStates)[number]['key'];

export type IncomeTypeFilter = (typeof incomeTypes)[number]['key'];

export interface IncomeSearchParams {
  state?: string;
  type?: string;
  page?: string | string[];
}

export interface IncomeFilters {
  state: IncomeStateFilter;
  type: IncomeTypeFilter;
}

export const incomeFilters = ({
  state,
  type,
}: IncomeSearchParams): IncomeFilters => {
  return {
    state: incomeStates.find((item) => item.key === state)?.key ?? 'all',
    type: incomeTypes.find((item) => item.key === type)?.key ?? 'all',
  };
};

export const incomeHref = (
  state: IncomeStateFilter,
  type: IncomeTypeFilter,
  id?: string,
  page = 1,
): string => {
  const params = new URLSearchParams();

  if (type !== 'all') {
    params.set('type', type);
  }

  if (state !== 'all') {
    params.set('state', state);
  }
  if (page > 1) {
    params.set('page', String(page));
  }

  const pathname = id ? `/incomes/${id}` : '/incomes';
  const query = params.toString();

  return query ? `${pathname}?${query}` : pathname;
};

export const incomePage = (value: string | string[] | undefined): number => {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page <= Math.floor(2147483647 / 25)
    ? page
    : 1;
};
