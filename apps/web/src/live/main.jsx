import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceLogin, loginVariants } from "./WorkspaceLogin";
import { StaffVerificationError } from "./staff-verification";
import "../styles.css";
import "../theme/primitives.css";

const apiOrigin = import.meta.env.VITE_API_BASE_URL;
const control = import.meta.env.VITE_SHOPSURE_WORKSPACE === "control";
const variant = loginVariants[control ? "control" : "operations"];
const { title, roles: accepted } = variant;
const staffSignIn = "/api/auth/staff/sign-in/email";
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

class WorkspaceUnavailable extends Error {
  retryable = true;
}

async function api(path, body, captchaToken) {
  if (!apiOrigin)
    throw new WorkspaceUnavailable(
      "The ShopSure API address has not been configured.",
    );
  const response = await fetch(new URL(path, apiOrigin), {
    credentials: "include",
    ...(body !== undefined && {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ShopSure-Request": "1",
        ...(captchaToken && { "X-Captcha-Response": captchaToken }),
      },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new WorkspaceUnavailable(
      "ShopSure is temporarily unavailable. Please retry.",
    );
  });
  if (response.status === 401 && path === "/api/me") return null;
  if (response.status === 403 && path === "/api/me") return { role: null };
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (
      path === staffSignIn &&
      ["MISSING_RESPONSE", "VERIFICATION_FAILED", "UNKNOWN_ERROR"].includes(
        error.code,
      )
    )
      throw new StaffVerificationError();
    if (response.status >= 500 && (path === "/api/me" || path === staffSignIn))
      throw new WorkspaceUnavailable(
        "ShopSure is temporarily unavailable. Please retry.",
      );
    if (error.error === "invalid_pickup_code")
      throw new Error("Check the pickup code and try again.");
    if (response.status === 409)
      throw new Error("This order has changed. Refresh and try again.");
    if (response.status === 429)
      throw new Error("Too many attempts. Wait before trying again.");
    if (path === staffSignIn) {
      throw new Error("The email or password was not accepted.");
    }
    throw new Error("ShopSure could not complete this request. Please retry.");
  }
  return response.json();
}

function Region({ heading, path, children, version }) {
  const [request, setRequest] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    api(path).then(
      (data) => {
        if (current) setRequest({ data });
      },
      (error) => {
        if (current) setRequest({ error: error.message });
      },
    );
    return () => {
      current = false;
    };
  }, [path, version, retry]);
  const refresh = () => {
    setRequest({ loading: true });
    setRetry((value) => value + 1);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {heading}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {request.loading && (
          <div role="status">
            <span className="sr-only">Loading {heading}</span>
            <Skeleton className="h-12 w-full" />
          </div>
        )}
        {request.error && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="status">{request.error}</p>
            <Button type="button" size="sm" variant="outline" onClick={refresh}>
              Retry
            </Button>
          </div>
        )}
        {request.data?.length === 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <p>No {heading.toLowerCase()} to display.</p>
            <Button type="button" size="sm" variant="outline" onClick={refresh}>
              Refresh
            </Button>
          </div>
        )}
        {request.data?.length > 0 && children(request.data, refresh)}
      </CardContent>
    </Card>
  );
}

function Order({ order, role, updated }) {
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const action =
    role === "retailer" && order.status === "paid"
      ? ["pack", "Mark packed"]
      : role === "pickup_operator" && order.status === "packed"
        ? ["ready", "Ready for pickup"]
        : role === "pickup_operator" && order.status === "ready_for_pickup"
          ? ["release", "Release pickup"]
          : null;
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setFailure("");
    try {
      await api(`/api/orders/${order.id}/fulfillment`, {
        action: action[0],
        ...(action[0] === "release" && { code: code.trim().toUpperCase() }),
      });
      updated();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <li className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{order.id.slice(0, 8)}</span>
        <Badge
          variant={
            ["paid", "released"].includes(order.status)
              ? "success-light"
              : "secondary"
          }
        >
          {order.status.replaceAll("_", " ")}
        </Badge>
        <span className="tabular-nums">
          {money.format(order.total_minor / 100)}
        </span>
      </div>
      <ul className="flex flex-col gap-1 text-muted-foreground">
        {order.items?.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.name}
            {item.size ? ` · ${item.size}` : ""}
          </li>
        ))}
      </ul>
      {action && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          {action[0] === "release" && (
            <label className="flex flex-col gap-1 text-xs">
              Pickup code
              <Input
                required
                pattern="[A-Fa-f0-9]{16}"
                maxLength={16}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          )}
          <Button type="submit" size="sm" disabled={pending}>
            {action[1]}
          </Button>
        </form>
      )}
      {failure && (
        <p role="status" className="text-destructive">
          {failure}
        </p>
      )}
    </li>
  );
}

function Workspace() {
  const [account, setAccount] = useState(undefined);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [sessionError, setSessionError] = useState(null);
  const refresh = useCallback(() => {
    setSessionError(null);
    return api("/api/me").then(setAccount, setSessionError);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function signIn(credentials, token) {
    await api(staffSignIn, credentials, token);
    const result = await api("/api/me");
    if (!result)
      throw new Error(
        "Your browser did not retain the session. Open this workspace in a browser that supports partitioned cookies.",
      );
    setAccount(result);
  }

  async function signOut() {
    setBusy(true);
    try {
      await api("/api/auth/sign-out", {});
      setAccount(null);
      setProblem("");
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!account)
    return (
      <WorkspaceLogin
        variant={variant}
        checking={account === undefined}
        sessionError={sessionError}
        onRetry={refresh}
        onSignIn={signIn}
      />
    );

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 p-4 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setVersion((value) => value + 1)}
          >
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
        </div>
      </header>
      {problem && (
        <p role="status" className="text-destructive">
          {problem}
        </p>
      )}
      {accepted.includes(account.role) ? (
        <>
          <Region heading="Orders" path="/api/orders" version={version}>
            {(orders, refreshOrders) => (
              <ul className="flex flex-col gap-3">
                {orders.map((order) => (
                  <Order
                    key={order.id}
                    order={order}
                    role={account.role}
                    updated={refreshOrders}
                  />
                ))}
              </ul>
            )}
          </Region>
          {control && (
            <Region
              heading="Audit events"
              path="/api/admin/audit"
              version={version}
            >
              {(events) => (
                <ul className="flex flex-col gap-2">
                  {events.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap items-center gap-2 border-b pb-2"
                    >
                      <time
                        className="text-xs text-muted-foreground"
                        dateTime={event.occurred_at}
                      >
                        {new Date(event.occurred_at).toLocaleString()}
                      </time>
                      <span>{event.action.replaceAll("_", " ")}</span>
                      <span className="text-xs text-muted-foreground">
                        {event.subject_id.slice(0, 8)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Region>
          )}
        </>
      ) : (
        <p role="status">
          This account does not have access to this workspace.
        </p>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<Workspace />);
