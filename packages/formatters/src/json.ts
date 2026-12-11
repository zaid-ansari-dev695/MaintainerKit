export function formatJsonReport(data: unknown, pretty = true): string {
  return pretty ? JSON.stringify(data, null, 2) + '\n' : JSON.stringify(data);
}
