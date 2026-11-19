import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import campaign from "./assets/workspace-campaign.webp";
import { createStaffVerification } from "./staff-verification";
import "./workspace-login.css";

export const loginVariants = {
  operations: {
    title: "ShopSure Operations",
    description: "Sign in to coordinate orders, pickups and fulfilment.",
    roles: ["retailer", "pickup_operator"],
  },
  control: {
    title: "ShopSure Control",
    description: "Sign in to manage the marketplace, partners and performance.",
    roles: ["admin", "superadmin"],
  },
};

export function WorkspaceLogin({
  variant,
  checking,
  sessionError,
  onRetry,
  onSignIn,
}) {
  const [visible, setVisible] = useState(false);
  const [invalid, setInvalid] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const pending = useRef(false);
  const form = useRef(null);
  const errorSummary = useRef(null);
  const widgetHost = useRef(null);
  const verification = useRef(null);
  const problem = sessionError || failure;

  useEffect(() => {
    if (problem) errorSummary.current?.focus();
  }, [problem]);

  useEffect(() => () => verification.current?.dispose(), []);

  function clearField(field) {
    setInvalid((errors) => ({ ...errors, [field]: undefined }));
    setFailure(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const { email: emailField, password: passwordField } =
      event.currentTarget.elements;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const errors = {
      email: !email
        ? "Enter your email address."
        : emailField.validity.typeMismatch
          ? "Enter a valid email address."
          : undefined,
      password: !password ? "Enter your password." : undefined,
    };
    setInvalid(errors);
    setFailure(null);
    if (errors.email || errors.password) {
      (errors.email ? emailField : passwordField).focus();
      return;
    }

    pending.current = true;
    setBusy(true);
    try {
      verification.current ??= createStaffVerification(
        widgetHost.current,
        import.meta.env.VITE_TURNSTILE_SITE_KEY,
        setInteractive,
      );
      const token = await verification.current.execute();
      await onSignIn({ email, password }, token);
    } catch (error) {
      setFailure(error);
    } finally {
      verification.current?.reset();
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="workspace-login" aria-labelledby="workspace-login-title">
      <Card className="workspace-login-card">
        <div className="workspace-login-visual">
          <img src={campaign} alt="" fetchPriority="high" />
          <span className="workspace-login-wordmark" aria-hidden="true">
            Shop<span>Sure</span>
          </span>
        </div>
        <div className="workspace-login-panel">
          <header className="workspace-login-heading">
            <p className="workspace-login-eyebrow">{variant.title}</p>
            <h1 id="workspace-login-title">Welcome back</h1>
            <p className="workspace-login-description">{variant.description}</p>
          </header>

          <form
            ref={form}
            onSubmit={submit}
            noValidate
            className="workspace-login-form"
            aria-busy={busy || checking}
          >
            <div className="workspace-login-fields">
              {checking && !sessionError && (
                <div className="workspace-login-loading" role="status">
                  <span className="sr-only">Checking session</span>
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              )}
              {!checking && (
                <>
                  <div className="workspace-login-field">
                    <label htmlFor="workspace-email">Email</label>
                    <div className="workspace-login-input">
                      <Mail
                        className="workspace-login-field-icon"
                        size={18}
                        aria-hidden="true"
                      />
                      <Input
                        id="workspace-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="you@example.com"
                        required
                        aria-invalid={!!invalid.email}
                        aria-describedby={
                          invalid.email ? "workspace-email-error" : undefined
                        }
                        readOnly={busy}
                        onChange={() => clearField("email")}
                      />
                    </div>
                    {invalid.email && (
                      <p id="workspace-email-error" role="alert">
                        {invalid.email}
                      </p>
                    )}
                  </div>
                  <div className="workspace-login-field">
                    <label htmlFor="workspace-password">Password</label>
                    <div className="workspace-login-input">
                      <LockKeyhole
                        className="workspace-login-field-icon"
                        size={18}
                        aria-hidden="true"
                      />
                      <Input
                        id="workspace-password"
                        name="password"
                        type={visible ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        required
                        aria-invalid={!!invalid.password}
                        aria-describedby={
                          invalid.password
                            ? "workspace-password-error"
                            : undefined
                        }
                        readOnly={busy}
                        onChange={() => clearField("password")}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="workspace-login-reveal"
                        aria-label={visible ? "Hide password" : "Show password"}
                        aria-controls="workspace-password"
                        onClick={() => setVisible((value) => !value)}
                      >
                        {visible ? (
                          <EyeOff className="size-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="size-[18px]" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                    {invalid.password && (
                      <p id="workspace-password-error" role="alert">
                        {invalid.password}
                      </p>
                    )}
                  </div>
                </>
              )}
              <div
                ref={widgetHost}
                className="workspace-login-verification"
                data-interactive={interactive || undefined}
              />
              {problem && (
                <div className="workspace-login-error">
                  <p ref={errorSummary} tabIndex={-1} role="alert">
                    {problem.message}
                  </p>
                  {(sessionError || failure?.retryable) && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        sessionError ? onRetry() : form.current.requestSubmit()
                      }
                    >
                      Retry
                    </Button>
                  )}
                </div>
              )}
            </div>
            <footer className="workspace-login-footer">
              {!checking && (
                <Button
                  type="submit"
                  size="lg"
                  className="workspace-login-submit"
                  disabled={busy}
                >
                  {busy && (
                    <LoaderCircle
                      className="animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                  {busy ? "Signing in…" : "Sign in"}
                  {!busy && <ArrowRight aria-hidden="true" />}
                </Button>
              )}
              <p>Secure access for authorised ShopSure staff.</p>
            </footer>
          </form>
          {busy && (
            <span className="sr-only" role="status">
              Signing in…
            </span>
          )}
        </div>
      </Card>
    </main>
  );
}
