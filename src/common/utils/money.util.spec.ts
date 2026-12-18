import {
  calculateLineTotalSantim,
  calculateOrderTotalSantim,
  formatEtb,
} from './money.util';

describe('money.util', () => {
  it('formats santim integers into ETB strings', () => {
    expect(formatEtb(24000)).toBe('240.00 ETB');
    expect(formatEtb(19500)).toBe('195.00 ETB');
    expect(formatEtb(115000)).toBe('1,150.00 ETB');
  });

  it('calculates line and order santim totals accurately', () => {
    const line1 = calculateLineTotalSantim(24000, 2);
    const line2 = calculateLineTotalSantim(12000, 1);
    expect(line1).toBe(48000);
    expect(calculateOrderTotalSantim([line1, line2])).toBe(60000);
  });
});
