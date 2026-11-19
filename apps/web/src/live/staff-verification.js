const scriptUrl =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptLoading;

export class StaffVerificationError extends Error {
  retryable = true;

  constructor(message = "Verification failed or expired. Please retry.") {
    super(message);
  }
}

function loadTurnstile() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      function failed() {
        clearTimeout(timeout);
        script.remove();
        reject(
          new StaffVerificationError(
            "Verification could not load. Please retry.",
          ),
        );
      }
      const timeout = setTimeout(failed, 12000);
      script.async = true;
      script.src = scriptUrl;
      script.onerror = failed;
      script.onload = () => {
        clearTimeout(timeout);
        if (window.turnstile?.render) resolve(window.turnstile);
        else failed();
      };
      document.head.append(script);
    }).catch((error) => {
      scriptLoading = undefined;
      throw error;
    });
  }
  return scriptLoading;
}

export function createStaffVerification(element, sitekey, onInteraction) {
  let turnstile;
  let widget;
  let size;
  let theme;
  let attempt;
  let disposed = false;

  function settle(token) {
    if (!attempt) return;
    const { resolve, reject, timeout } = attempt;
    attempt = undefined;
    clearTimeout(timeout);
    if (token) resolve(token);
    else reject(new StaffVerificationError());
  }

  function remove() {
    if (widget == null) return;
    const previous = widget;
    widget = undefined;
    try {
      turnstile.remove(previous);
    } catch {
      element.replaceChildren();
    }
  }

  return {
    async execute() {
      if (!sitekey)
        throw new StaffVerificationError(
          "Verification is unavailable. Please retry.",
        );
      turnstile = await loadTurnstile();
      if (disposed) throw new StaffVerificationError();
      const nextSize = element.clientWidth < 300 ? "compact" : "flexible";
      const nextTheme = document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
      if (widget == null || size !== nextSize || theme !== nextTheme) {
        remove();
        size = nextSize;
        theme = nextTheme;
        try {
          widget = turnstile.render(element, {
            sitekey,
            size,
            theme,
            action: "staff-login",
            appearance: "interaction-only",
            execution: "execute",
            retry: "never",
            "refresh-expired": "never",
            "refresh-timeout": "never",
            "response-field": false,
            callback: (token) => settle(token),
            "before-interactive-callback": () => {
              if (attempt) onInteraction(true);
            },
            "after-interactive-callback": () => onInteraction(false),
            "expired-callback": () => settle(),
            "timeout-callback": () => settle(),
            "unsupported-callback": () => settle(),
            "error-callback": () => {
              settle();
              return true;
            },
          });
        } catch {
          throw new StaffVerificationError();
        }
        if (widget == null) throw new StaffVerificationError();
      }
      return new Promise((resolve, reject) => {
        attempt = { resolve, reject, timeout: setTimeout(settle, 120000) };
        try {
          turnstile.execute(element);
        } catch {
          settle();
        }
      });
    },
    reset() {
      if (disposed) return;
      settle();
      onInteraction(false);
      if (widget == null) return;
      try {
        turnstile.reset(widget);
      } catch {
        remove();
      }
    },
    dispose() {
      settle();
      if (widget != null) {
        try {
          turnstile.reset(widget);
        } catch {
          remove();
        }
        remove();
      }
      disposed = true;
    },
  };
}
