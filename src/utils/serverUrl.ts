export function normalizeServerUrl(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withScheme);
    if (!url.hostname) {
      return '';
    }

    // Allow hostnames with a dot, or IPv4 / localhost for LAN installs.
    const host = url.hostname.toLowerCase();
    const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
    if (!host.includes('.') && host !== 'localhost' && !isIpv4) {
      return '';
    }

    return url.origin.replace(/\/$/, '');
  } catch {
    return '';
  }
}
