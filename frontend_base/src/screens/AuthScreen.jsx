import {
  validateCustomerForm,
  requestDemoRecovery,
} from "../services/authMock";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
  ChevronRight,
} from "lucide-react";
import { ASSET } from "../data/catalog";
import { tap } from "../components/UI";

export default function AuthScreen({
  onBack,
  onSignIn,
  onSocial,
  onToast,
  pendingCheckout,
  onPartner,
}) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [recovery, setRecovery] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const submit = (e) => {
    e.preventDefault();
    setError("");
    try {
      validateCustomerForm({ email, password, name }, mode);
      if (mode === "reset") {
        setRecovery(requestDemoRecovery(email));
        return;
      }
    } catch (error) {
      setError(error.message);
      return;
    }
    onSignIn({ email, name: name.trim() || "ShopSure Shopper", remember });
  };
  return (
    <div className="h-full bg-white flex flex-col min-h-0">
      <div className="scroll-area flex-1 overflow-y-auto pb-8">
        <div className="auth-hero">
          <img
            src={`${ASSET}editorial.webp`}
            alt="ShopSure emerald fashion edit"
          />
          <button aria-label="Go back" onClick={onBack}>
            ← Back
          </button>
          <img
            className="auth-logo"
            src={`${ASSET}logo-header.webp`}
            alt="ShopSure"
          />
        </div>
        <motion.div
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white relative z-10 rounded-t-[28px] -mt-[13px] px-5 pt-5 pb-5"
        >
          <>
            <motion.div
              key={mode}
              initial={false}
              animate={{ opacity: 1, x: 0 }}

              transition={{ duration: 0.2 }}
            >
              <h1 className="text-[30px] leading-none font-black tracking-[-.055em] text-[#111a2c]">
                {mode === "login" ? (
                  <>
                    Welcome <span className="text-brand-700">Back</span>
                  </>
                ) : mode === "signup" ? (
                  <>
                    Join <span className="text-brand-700">ShopSure</span>
                  </>
                ) : (
                  <>
                    Reset <span className="text-brand-700">Password</span>
                  </>
                )}
              </h1>
              <p className="text-[13px] text-[#808591] leading-[19px] mt-2 mb-5">
                {mode === "login"
                  ? "Sign in to continue shopping your favorite looks."
                  : mode === "signup"
                    ? "Your next favorite find is just a tap away."
                    : "Enter your email or phone to start account recovery."}
              </p>
            </motion.div>
          </>
          {pendingCheckout && (
            <p className="demo-note">
              Sign in or create a customer demo account to continue checkout.
              Your bag is saved.
            </p>
          )}
          {recovery && (
            <p role="status" className="demo-note">
              {recovery}
            </p>
          )}
          <form onSubmit={submit} className="space-y-3" noValidate>
            {mode === "signup" && (
              <label className="auth-input">
                <UserRound size={19} className="shrink-0" />
                <input
                  type="text"
                  placeholder="Your name"
                  aria-label="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            <label className="auth-input">
              <Mail size={19} className="shrink-0" />
              <input
                type="text"
                inputMode="email"
                autoComplete="username"
                placeholder="Email or phone number"
                aria-label="Email or phone number"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
              />
            </label>
            {mode !== "reset" && (
              <label className="auth-input">
                <LockKeyhole size={19} className="shrink-0" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  aria-label="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((p) => !p)}
                  className="text-[#77808b]"
                >
                  {showPassword ? <Eye size={19} /> : <EyeOff size={19} />}
                </button>
              </label>
            )}
            {error && (
              <p
                role="alert"
                className="text-[#cf3642] text-[11px] font-medium"
              >
                {error}
              </p>
            )}
            {mode === "login" && (
              <div className="flex items-center justify-between gap-1 py-1">
                <label className="text-[11px] flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span
                    className={`w-[20px] h-[20px] rounded-[5px] grid place-items-center border ${remember ? "bg-brand-600 border-brand-600 text-white" : "border-[#d5dbe0]"}`}
                  >
                    {remember && <Check size={16} />}
                  </span>
                  <span>Remember demo profile</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("reset");
                    setError("");
                  }}
                  className="text-[11px] font-semibold text-brand-700"
                >
                  Forgot Password?
                </button>
              </div>
            )}
            <motion.button
              {...tap}
              type="submit"
              className="w-full rounded-full h-[49px] flex items-center justify-center gap-3 text-white font-extrabold text-[17px] bg-gradient-to-r from-brand-700 via-[#008044] to-[#54bd2c] shadow-[0_7px_16px_rgba(0,120,40,.15)]"
            >
              {mode === "login"
                ? "Log In"
                : mode === "signup"
                  ? "Create Account"
                  : "Request demo recovery"}
              <ArrowRight size={21} />
            </motion.button>
          </form>
          <div className="flex justify-center items-center gap-1 mt-6 text-[12px] text-[#848994]">
            {mode === "login"
              ? "Don't have an account?"
              : mode === "signup"
                ? "Already have an account?"
                : "Remember your password?"}
            <button
              className="text-brand-700 font-semibold"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Sign Up" : "Log In"}
            </button>
          </div>
          <button className="secondary" onClick={onPartner}>
            Partner & staff demo access
          </button>
          <p className="text-center mt-4 text-[10px] text-[#9fa9a3]">
            DEMO • Use fictional credentials. No password is stored.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
