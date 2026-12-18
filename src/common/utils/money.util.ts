export function formatEtb(santim: number): string {
  const etb = santim / 100;
  return `${etb.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;
}

export function calculateLineTotalSantim(
  unitPriceSantim: number,
  quantity: number,
): number {
  return unitPriceSantim * quantity;
}

export function calculateOrderTotalSantim(
  lineTotals: readonly number[],
): number {
  return lineTotals.reduce((sum, lineTotal) => sum + lineTotal, 0);
}
