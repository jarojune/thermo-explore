import { describe, expect, it } from 'vitest';
import { autoUnit, formatMeasurement, formatNumber, formatQuantity } from './format';

describe('formatting', () => {
  it('uses scientific notation outside [1e-3, 1e6)', () => {
    expect(formatNumber(1234.5678)).toBe('1235');
    expect(formatNumber(4.1419e-4, 3)).toBe('4.14 × 10⁻⁴');
    expect(formatNumber(-2.5e7, 2)).toBe('−2.5 × 10⁷');
    expect(formatNumber(NaN)).toBe('—');
  });

  it('picks a unit that keeps numbers readable', () => {
    expect(autoUnit(4.1e-4, 'P2')).toBe('µN/m');
    expect(autoUnit(1.1e-3, 'P2')).toBe('mN/m');
    expect(autoUnit(250_000, 'P')).toBe('kPa');
    expect(autoUnit(300, 'T')).toBe('K');
    expect(formatQuantity(0.0224, 'V')).toBe('22.4 L');
  });

  it('rounds a measurement to its error', () => {
    expect(formatMeasurement(4.14237e-4, 1.23e-6, 'P2', 'mN/m')).toBe('0.4142 ± 0.0012 mN/m');
    expect(formatMeasurement(299.8312, 0.4271, 'T', 'K')).toBe('299.83 ± 0.43 K');
  });
});
