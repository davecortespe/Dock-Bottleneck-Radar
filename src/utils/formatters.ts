export function formatRounded(value: number, precision: number): string {
  return value.toFixed(precision);
}

export function formatNullable(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "";
  }
  return value.toFixed(2);
}

export function formatHours(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "N/A";
  }
  return `${value.toFixed(2)} h`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }
  return date.toLocaleString();
}

export function formatParamValue(value: number, precision = 0): string {
  return precision > 0 ? value.toFixed(precision) : `${Math.round(value)}`;
}
