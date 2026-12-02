const statusMessages = {
  400: "Check the submitted information.",
  401: "Your session has expired. Sign in to continue.",
  403: "Your account does not have permission for this operation.",
  404: "This record is no longer available.",
  409: "The record changed. Review the current value before saving.",
  422: "Check the submitted information.",
  429: "Too many requests. Wait before trying again.",
};

const readFailureMessages = {
  timeout: "ShopSure took too long to respond. Please retry.",
  connection_failed:
    "Could not connect to ShopSure. Check your connection and retry.",
  offline: "You’re offline. Reconnect to refresh ShopSure.",
};

function parseRetryAfter(value, now) {
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? now + seconds * 1000 : null;
  }
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(date, now) : null;
}

export class ApiFailure extends Error {
  constructor({
    status = 0,
    code,
    message,
    requestId,
    fieldErrors,
    retryAt,
    mutation,
  }) {
    const outcomeUnknown = mutation && (status === 0 || status >= 500);
    super(
      message ??
        (outcomeUnknown
          ? "ShopSure could not confirm the change. Check the current value before trying again."
          : (statusMessages[status] ??
            readFailureMessages[code] ??
            "ShopSure is temporarily unavailable. Please retry.")),
    );
    this.name = "ApiFailure";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.fieldErrors = fieldErrors;
    this.retryAt = retryAt;
    this.outcomeUnknown = Boolean(outcomeUnknown);
    this.retryable =
      !mutation && (status === 0 || status === 429 || status >= 500);
  }
}

export async function requestJson(
  url,
  { timeoutMs = 12000, onResponse, signal, ...options } = {},
) {
  const mutation = Boolean(
    options.method && !["GET", "HEAD"].includes(options.method),
  );
  const controller = new AbortController();
  const started = performance.now();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const payload = await response.json().catch((error) => {
      if (controller.signal.aborted) throw error;
      return undefined;
    });
    if (onResponse) {
      try {
        onResponse({
          status: response.status,
          durationMs: Math.round(performance.now() - started),
          contentLength: response.headers.get("Content-Length"),
        });
      } catch {
        // Observability callbacks must not affect the outcome of a request.
      }
    }
    const requestId =
      response.headers.get("X-Request-ID") ?? payload?.requestId;
    if (!response.ok) {
      const now = new Date().getTime();
      const suppliedRetryAt = parseRetryAfter(
        response.headers.get("Retry-After"),
        now,
      );
      throw new ApiFailure({
        status: response.status,
        code: payload?.code ?? payload?.error,
        requestId,
        fieldErrors: payload?.fieldErrors,
        retryAt:
          response.status === 429 ? (suppliedRetryAt ?? now + 5000) : null,
        mutation,
      });
    }
    if (payload === undefined) {
      throw new ApiFailure({
        code: "unexpected_response",
        requestId,
        mutation,
      });
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiFailure) throw error;
    throw new ApiFailure({
      code: controller.signal.aborted
        ? "timeout"
        : globalThis.navigator?.onLine === false
          ? "offline"
          : "connection_failed",
      mutation,
    });
  } finally {
    signal?.removeEventListener("abort", abort);
    clearTimeout(timer);
  }
}
