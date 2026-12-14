export function normalizeApiBaseUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') {
    return '';
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }
  return trimmed.replace(/\/+$/, '');
}

export function getConfiguredApiBaseUrl(): string {
  const env = (import.meta as { env?: { VITE_API_BASE_URL?: unknown } }).env;
  return normalizeApiBaseUrl(env?.VITE_API_BASE_URL);
}

export function resolveApiUrl(
  endpointPath: string,
  apiBaseUrl: string = getConfiguredApiBaseUrl(),
): string {
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const normalizedBase = normalizeApiBaseUrl(apiBaseUrl);
  if (!normalizedBase) {
    return normalizedPath;
  }
  return `${normalizedBase}${normalizedPath}`;
}
