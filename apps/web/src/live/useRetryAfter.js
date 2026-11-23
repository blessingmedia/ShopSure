import { useEffect, useState } from "react";

export function useRetryAfter(retryAt) {
  const [, setExpiredAt] = useState(null);
  useEffect(() => {
    if (!retryAt) return;
    let timer;
    function tick() {
      const remaining = retryAt - new Date().getTime();
      if (remaining > 0) timer = setTimeout(tick, Math.min(remaining, 60000));
      else setExpiredAt(retryAt);
    }
    tick();
    return () => clearTimeout(timer);
  }, [retryAt]);
  return Boolean(retryAt && retryAt > new Date().getTime());
}
