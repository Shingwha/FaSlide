import raw from "../data/report.json";

export interface ReportRow {
  id: string;
  name: string;
  value: number;
}

export interface ReportMetric {
  id: string;
  label: string;
  value: string;
}

export interface ReportData {
  title: string;
  showAppendix: boolean;
  metrics: ReportMetric[];
  rows: ReportRow[];
}

export const report: ReportData = raw;

export function sumValues(rows: readonly ReportRow[]): number {
  return rows.reduce((total, row) => total + row.value, 0);
}
