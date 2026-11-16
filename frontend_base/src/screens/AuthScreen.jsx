import BrandLogo from "../components/BrandLogo";
﻿import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import {
  validateCustomerForm,
  requestDemoRecovery,
} from "../services/authMock";
import { ASSET } from "../data/catalog";
import { Button } from "../components/ui/button";
import { ThemeToggle } from "../theme/ThemeProvider";
import "./auth.css";
function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285f4"
        d="M21.8 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.5a4.8 4.8 0 0 1-2 3.1V20h3.4c2-1.9 2.9-4.5 2.9-7.8Z"
      />
      <path
        fill="#34a853"
        d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.7a6.4 6.4 0 0 1-9.5-3.4H2.5v2.8A10.4 10.4 0 0 0 12 22Z"
      />
      <path
        fill="#fbbc05"
        d="M6 13.4a6.2 6.2 0 0 1 0-3.8V6.8H2.5a10.2 10.2 0 0 0 0 9.4L6 13.4Z"
      />
      <path
        fill="#ea4335"
        d="M12 5.2c1.6 0 3 .6 4.1 1.6l3.1-3.1A10.1 10.1 0 0 0 2.5 6.8L6 9.6A6.2 6.2 0 0 1 12 5.2Z"
      />
    </svg>
  );
}
export default function AuthScreen({
  onBack,
  onSignIn,
  pendingCheckout,
  onPartner,
}) {
  const [mode, setMode] = useState("login"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [showPassword, setShowPassword] = useState(false),
    [remember, setRemember] = useState(false),
    [error, setError] = useState(""),
    [recovery, setRecovery] = useState(""),
    [busy, setBusy] = useState(false),
    [googleNotice, setGoogleNotice] = useState("");
  const form = useRef(null),
    lock = useRef(false);
  function changeMode(next) {
    setMode(next);
    setError("");
    setRecovery("");
    setGoogleNotice("");
  }
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setRecovery("");
    try {
      validateCustomerForm({ email, password, name }, mode);
    } catch (err) {
      setError(err.message);
      const field = !email.trim()
        ? "email"
        : mode === "signup" && !name.trim()
          ? "name"
          : "password";
      form.current?.elements.namedItem(field)?.focus();
      return;
    }
    if (mode === "reset") {
      setRecovery(requestDemoRecovery(email));
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      await onSignIn({
        email,
        name: name.trim() || "ShopSure Shopper",
        remember,
        mode,
      });
    } catch (err) {
      setError(err.message || "Could not sign in. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function google() {
    const configured = import.meta.env.VITE_GOOGLE_AUTH_URL;
    if (!configured) {
      setGoogleNotice(
        "Google sign-in is not connected to this demo yet. Continue with email below; no Google account has been signed in.",
      );
      return;
    }
    try {
      const target = new URL(configured, location.origin);
      if (target.protocol !== "https:" && target.origin !== location.origin)
        throw Error();
      location.assign(target.href);
    } catch {
      setGoogleNotice(
        "The Google sign-in connection needs attention. Continue with email or contact ShopSure support.",
      );
    }
  }
  return (
    <div className="ss-auth">
      <div className="ss-auth-main">
        <header className="ss-auth-header">
          <button
            type="button"
            className="ss-auth-back"
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>
          <BrandLogo
            lightSrc={`${ASSET}shopsure_logo_transparent_background.png`}
          />
          <ThemeToggle />
        </header>
        <div className="ss-auth-content">
          <div className="ss-auth-mobile-image">
            <img src={`${ASSET}editorial.webp`} alt="ShopSure fashion edit" />
            <span>Your next good find.</span>
          </div>
          <div className="ss-auth-form">
            <h1>
              {mode === "signup"
                ? "A little more you."
                : mode === "reset"
                  ? "Let’s get you back."
                  : "Welcome back."}
            </h1>
            <p className="ss-auth-description">
              {mode === "signup"
                ? "Make space for your next favourite find."
                : mode === "reset"
                  ? "Enter your email or phone number to request recovery."
                  : pendingCheckout
                    ? "Your bag is waiting. Sign in to finish checkout."
                    : "Your favourites. Your finds. All right here."}
            </p>
            {mode !== "reset" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={google}
                >
                  <GoogleMark />
                  Continue with Google
                </Button>
                {googleNotice && (
                  <p className="ss-auth-notice" role="status">
                    {googleNotice}
                  </p>
                )}
                <div className="ss-auth-divider">
                  <span>or continue with email</span>
                </div>
              </>
            )}
            <form ref={form} onSubmit={submit} noValidate>
              {mode === "signup" && (
                <label className="ss-auth-field">
                  <span>Your name</span>
                  <div>
                    <UserRound size={18} />
                    <input
                      name="name"
                      autoComplete="name"
                      aria-label="Your name"
                      placeholder="How should we call you?"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                    />
                  </div>
                </label>
              )}
              <label className="ss-auth-field">
                <span>Email or phone number</span>
                <div>
                  <Mail size={18} />
                  <input
                    name="email"
                    type="text"
                    inputMode="email"
                    autoComplete="username"
                    aria-label="Email or phone number"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError("");
                    }}
                    maxLength={120}
                  />
                </div>
              </label>
              {mode !== "reset" && (
                <label className="ss-auth-field">
                  <span>Password</span>
                  <div>
                    <LockKeyhole size={18} />
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                      aria-label="Password"
                      placeholder={
                        mode === "signup"
                          ? "At least 6 characters"
                          : "Your password"
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                      maxLength={128}
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              )}
              {mode === "login" && (
                <div className="ss-auth-options">
                  <label>
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <span>Remember demo profile</span>
                  </label>
                  <button type="button" onClick={() => changeMode("reset")}>
                    Forgot Password?
                  </button>
                </div>
              )}
              {mode === "signup" && (
                <p className="ss-auth-helper">
                  Demo account only. Your password is never stored.
                </p>
              )}
              {error && (
                <p className="ss-auth-error" role="alert">
                  {error}
                </p>
              )}
              {recovery && (
                <p className="ss-auth-notice" role="status">
                  {recovery}
                </p>
              )}
              <Button type="submit" size="lg" disabled={busy}>
                <span>
                  {busy
                    ? "Signing you in…"
                    : mode === "login"
                      ? "Log In"
                      : mode === "signup"
                        ? "Create Account"
                        : "Request demo recovery"}
                </span>
                {busy ? (
                  <LoaderCircle className="ss-auth-spinner" size={18} />
                ) : (
                  <ArrowRight className="ss-auth-submit-arrow" size={18} />
                )}
              </Button>
            </form>
            <div className="ss-auth-switch">
              <span>
                {mode === "login"
                  ? "New to ShopSure?"
                  : mode === "signup"
                    ? "Already found us?"
                    : "Remember your password?"}
              </span>
              <button
                type="button"
                onClick={() =>
                  changeMode(mode === "login" ? "signup" : "login")
                }
              >
                {mode === "login" ? "Sign Up" : "Log In"}
              </button>
            </div>
            <button
              className="ss-auth-partner"
              type="button"
              onClick={onPartner}
            >
              Partner & staff demo access
              <ArrowRight size={16} />
            </button>
            <p className="ss-auth-demo">
              <ShieldCheck size={14} />
              Demo workspace · use fictional details
            </p>
          </div>
        </div>
        <footer className="ss-auth-footer">
          <span>ShopSure · Zimbabwe</span>
          <span>Find your kind of good.</span>
        </footer>
      </div>
      <aside className="ss-auth-editorial" aria-label="ShopSure fashion edit">
        <img
          src={`${ASSET}editorial.webp`}
          alt="A ShopSure fashion look in emerald and ivory"
        />
        <div className="ss-auth-editorial-copy">
          <span>THE SHOPSURE EDIT</span>
          <h2>
            Good finds.
            <br />
            Great days.
          </h2>
          <p>A wardrobe that feels like you.</p>
          <div>
            <span>Harare</span>
            <span>Gweru</span>
            <span>And the towns in between.</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
