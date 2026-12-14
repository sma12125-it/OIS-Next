import {
  LivenessResponseSchema,
  ReadinessResponseSchema,
  type LivenessResponse,
  type ReadinessResponse,
} from '@ois/contracts';
import { resolveApiUrl } from './apiConfig.ts';

export interface HealthSnapshot {
  liveness: LivenessResponse;
  readiness: ReadinessResponse;
  readinessHttpStatus: number;
  contractValidated: true;
}

async function fetchJsonEndpoint(url: string): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(
      `Expected JSON response from ${url} (received status ${response.status}, content-type "${contentType || 'none'}").`,
    );
  }

  const body: unknown = await response.json();
  return { status: response.status, body };
}

export async function fetchRuntimeHealth(apiBaseUrl?: string): Promise<HealthSnapshot> {
  const [liveResult, readyResult] = await Promise.all([
    fetchJsonEndpoint(resolveApiUrl('/api/v1/health/live', apiBaseUrl)),
    fetchJsonEndpoint(resolveApiUrl('/api/v1/health/ready', apiBaseUrl)),
  ]);

  const parsedLive = LivenessResponseSchema.safeParse(liveResult.body);
  if (!parsedLive.success) {
    throw new Error(`Liveness payload failed contract validation: ${parsedLive.error.message}`);
  }

  const parsedReady = ReadinessResponseSchema.safeParse(readyResult.body);
  if (!parsedReady.success) {
    throw new Error(`Readiness payload failed contract validation: ${parsedReady.error.message}`);
  }

  return {
    liveness: parsedLive.data,
    readiness: parsedReady.data,
    readinessHttpStatus: readyResult.status,
    contractValidated: true,
  };
}
