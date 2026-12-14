import { describe, expect, it } from 'vitest';

import {
  formatAmountInput,
  formatCOP,
  formatCOPAccessible,
  formatCOPDecimal,
  parseAmountInput,
  roundMoney,
} from './money';

describe('money formatting', () => {
  it('formats COP with thousands separators and no decimals', () => {
    expect(formatCOP(10345000)).toBe('$10.345.000');
    expect(formatCOP(396533)).toBe('$396.533');
    expect(formatCOP(0)).toBe('$0');
    expect(formatCOP(-1500)).toBe('-$1.500');
  });

  it('formats cents only when explicitly requested', () => {
    expect(formatCOPDecimal('93452.51')).toBe('$93.452,51');
    expect(formatCOPDecimal(1000)).toBe('$1.000,00');
  });

  it('produces an accessible spoken amount', () => {
    expect(formatCOPAccessible(1234567)).toBe('1 234 567 pesos');
    expect(formatCOPAccessible(-500)).toBe('menos 500 pesos');
  });

  it('rounds half up at the cent level', () => {
    expect(roundMoney('10.005').toFixed(2)).toBe('10.01');
    expect(roundMoney('10.004').toFixed(2)).toBe('10.00');
  });
});

describe('parseAmountInput', () => {
  it('accepts comma decimals and plain values', () => {
    expect(parseAmountInput('1234,50')).toBe('1234.50');
    expect(parseAmountInput('1234.50')).toBe('1234.50');
    expect(parseAmountInput('0')).toBe('0.00');
  });

  it('rejects invalid or negative values', () => {
    expect(parseAmountInput('-100')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    for (const input of [
      '1.234.567',
      '$1234',
      '1 234',
      '1.234,56',
      '0.005',
      '100.49,00',
      '100,4.9',
    ]) {
      expect(parseAmountInput(input)).toBeNull();
    }
    expect(parseAmountInput('')).toBeNull();
  });

  it('preserves exact cents in editable amounts and large display totals', () => {
    expect(formatAmountInput(1234567)).toBe('1234567');
    expect(formatAmountInput('100.49')).toBe('100,49');
    expect(formatAmountInput('100.50')).toBe('100,50');
    expect(formatCOP('70999999999999.29')).toBe('$70.999.999.999.999,29');
  });
});
