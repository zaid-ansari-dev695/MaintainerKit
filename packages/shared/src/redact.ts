const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'aws-access-key', regex: /\b(AKIA[0-9A-Z]{16})\b/g },
  { name: 'github-token', regex: /\b(gh[pousr]_[A-Za-z0-9_]{20,})\b/g },
  { name: 'github-fine-grained-pat', regex: /\b(github_pat_[A-Za-z0-9_]{20,})\b/g },
  { name: 'slack-token', regex: /\b(xox[baprs]-[A-Za-z0-9-]{10,})\b/g },
  { name: 'stripe-live-key', regex: /\b(sk_live_[A-Za-z0-9]{16,})\b/g },
  {
    name: 'private-key-header',
    regex: /(-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----)/g,
  },
];

export function redactSecretValue(value: string, label = 'secret'): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return `[REDACTED:${label}]`;
  }
  if (trimmed.includes('PRIVATE KEY')) {
    return `[REDACTED:${label}]`;
  }
  if (trimmed.length <= 8) {
    return `[REDACTED:${label}]`;
  }
  const visiblePrefix = trimmed.slice(0, 4);
  return `${visiblePrefix}${'*'.repeat(Math.min(12, trimmed.length - 4))}`;
}

export function redactText(input: string): string {
  let output = input;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern.regex, (match) => redactSecretValue(match, pattern.name));
  }
  return output;
}
