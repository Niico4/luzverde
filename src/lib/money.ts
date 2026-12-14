import Decimal from 'decimal.js';

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export type MoneyValue = string | number | Decimal;

export function money(value: MoneyValue | null | undefined): Decimal {
  if (value === null || value === undefined || value === '')
    return new Decimal(0);
  return new Decimal(value);
}

export function roundMoney(value: MoneyValue | null | undefined): Decimal {
  return money(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function addMoney(
  ...values: Array<MoneyValue | null | undefined>
): Decimal {
  return values.reduce<Decimal>(
    (total, value) => total.plus(money(value)),
    new Decimal(0),
  );
}

export function sumMoney<T>(
  items: T[],
  pick: (item: T) => MoneyValue,
): Decimal {
  return items.reduce<Decimal>(
    (total, item) => total.plus(money(pick(item))),
    new Decimal(0),
  );
}

export function formatCOP(value: MoneyValue | null | undefined): string {
  return formatCOPDecimal(value).replace(/,00$/, '');
}

export function formatCOPDecimal(value: MoneyValue | null | undefined): string {
  const amount = roundMoney(value);
  const sign = amount.isNegative() ? '-' : '';
  const [whole = '0', cents = '00'] = amount.abs().toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${grouped},${cents}`;
}

export function formatCOPAccessible(
  value: MoneyValue | null | undefined,
): string {
  const amount = roundMoney(value);
  const sign = amount.isNegative() ? 'menos ' : '';
  const [whole, cents] = amount.abs().toFixed(2).split('.');
  const digits = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${digits} pesos${cents && cents !== '00' ? ` con ${cents.replace(/^0/, '')} centavos` : ''}`;
}

/** Validates an ungrouped amount before producing canonical decimal text. */
export function parseAmountInput(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const text = String(raw).trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(text)) return null;
  const value = money(text.replace(',', '.'));
  return value.lte('999999999999.99') ? value.toFixed(2) : null;
}

export function formatAmountInput(
  value: MoneyValue | null | undefined,
): string {
  if (value === null || value === undefined || value === '') return '';
  return roundMoney(value).toFixed(2).replace(/\.00$/, '').replace('.', ',');
}

export function percent(value: MoneyValue): string {
  return `${money(value).toDecimalPlaces(2).toString()}%`;
}
