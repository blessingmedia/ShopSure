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
import campaign from "./assets/workspace-campaign.webp";
import { createStaffVerification } from "./staff-verification";
import "./workspace-login.css";

export const loginVariants = {
  operations: {
    title: "ShopSure Operations",
    description: "Sign in to coordinate orders, pickups and fulfilment.",
    roles: ["admin", "retailer", "pickup_operator"],
  },
  control: {
    title: "ShopSure Control",
    description: "Sign in to manage the marketplace, partners and performance.",
    roles: ["superadmin"],
  },
};

export function WorkspaceLogin({ variant, onSignIn, onRecovery }) {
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
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recovered, setRecovered] = useState(false);

  useEffect(() => {
    if (!onRecovery) return;
    let active = true;
    onRecovery()
      .then((value) => {
        if (active) setRecoveryAvailable(value?.enabled === true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onRecovery]);

  useEffect(() => {
    if (failure) errorSummary.current?.focus();
  }, [failure]);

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
    <main
      className="workspace-login"
      aria-labelledby="workspace-login-title"
      data-recovering={recovering ? "" : undefined}
    >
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
            <h1 id="workspace-login-title">
              {recovering ? "Reset your password" : "Welcome back"}
            </h1>
            {!recovering && (
              <p className="workspace-login-description">
                {variant.description}
              </p>
            )}
          </header>

          {recovering ? (
            <StaffRecovery
              submit={onRecovery}
              onBack={(complete) => {
                setRecovered(complete);
                setRecovering(false);
              }}
            />
          ) : (
            <form
              ref={form}
              onSubmit={submit}
              noValidate
              className="workspace-login-form"
              aria-busy={busy}
            >
              <div className="workspace-login-fields">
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
                <div
                  ref={widgetHost}
                  className="workspace-login-verification"
                  data-interactive={interactive || undefined}
                />
                {failure && (
                  <div className="workspace-login-error">
                    <p ref={errorSummary} tabIndex={-1} role="alert">
                      {failure.message}
                    </p>
                    {failure.retryable && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => form.current.requestSubmit()}
                      >
                        Retry
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <footer className="workspace-login-footer">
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
                {recoveryAvailable && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setFailure(null);
                      setRecovered(false);
                      setRecovering(true);
                    }}
                  >
                    Forgot password?
                  </Button>
                )}
                {recovered && (
                  <p role="status">
                    Password updated. Sign in with your new password.
                  </p>
                )}
                <p>Secure access for authorised ShopSure staff.</p>
              </footer>
            </form>
          )}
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

function StaffRecovery({ submit, onBack }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const fields = useRef(null);
  useEffect(() => {
    fields.current?.elements[sent ? "code" : "email"]?.focus();
  }, [sent]);

  async function run(confirm) {
    if (
      lock.current ||
      (!confirm && !fields.current?.elements.email.checkValidity())
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    const values = new FormData(fields.current);
    try {
      await submit(confirm ? "confirm" : "request", {
        email: email.trim(),
        ...(confirm && {
          code: values.get("code"),
          password: values.get("password"),
        }),
      });
      if (confirm) onBack(true);
      else {
        const code = fields.current?.elements.code;
        if (code) code.value = "";
        setSent(true);
      }
    } catch (error) {
      setError(
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : error.status === 403 && confirm
            ? "Check the code or request another one."
            : "Could not confirm this step. Try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      ref={fields}
      className="workspace-login-form"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        void run(sent);
      }}
    >
      <div className="workspace-login-fields">
        <div className="workspace-login-field">
          <label htmlFor="recovery-email">Work email</label>
          <Input
            id="recovery-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            readOnly={sent}
            disabled={busy}
          />
        </div>
        {sent && (
          <>
            <p role="status">
              If your email can receive a code, it will arrive shortly. Enter
              the latest code within 10 minutes.
            </p>
            <div className="workspace-login-field">
              <label htmlFor="recovery-code">Six-digit code</label>
              <Input
                id="recovery-code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                onChange={(event) => {
                  event.currentTarget.value = event.currentTarget.value
                    .replace(/\D/g, "")
                    .slice(0, 6);
                }}
                required
                disabled={busy}
              />
            </div>
            <div className="workspace-login-field">
              <label htmlFor="recovery-password">New password</label>
              <Input
                id="recovery-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                disabled={busy}
              />
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer className="workspace-login-footer">
        <Button type="submit" disabled={busy}>
          {sent ? "Save new password" : "Send email code"}
        </Button>
        {sent && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => void run(false)}
          >
            Send another code
          </Button>
        )}
        {sent && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setSent(false);
              setError("");
            }}
          >
            Change work email
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => onBack(false)}
        >
          Back to sign in
        </Button>
      </footer>
    </form>
  );
}
