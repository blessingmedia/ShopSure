export class ApiFailure extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly fieldErrors?: Record<string, string>;
  readonly retryAt?: number | null;
  readonly outcomeUnknown: boolean;
  readonly retryable: boolean;
}
export function requestJson<T>(
  url: string | URL,
  options?: RequestInit & {
    timeoutMs?: number;
    onResponse?: (details: {
      status: number;
      durationMs: number;
      contentLength: string | null;
    }) => void;
  },
): Promise<T>;
