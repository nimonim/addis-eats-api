export function formatEtb(santim: number): string {
  const etb = santim / 100;
  return `${etb.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;
}
