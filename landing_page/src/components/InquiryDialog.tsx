import { useEffect, useRef, useState, type FormEvent } from "react";
import { categories, site, towns, type Inquiry } from "../site";

const titles: Record<Inquiry, string> = {
  customer: "A little closer to your next look.",
  retailer: "Let’s meet your business.",
  investor: "A closer look at ShopSure.",
  contact: "Let’s start with the details.",
};
const labels: Record<Inquiry, string> = {
  customer: "EARLY ACCESS · FREE FOR CUSTOMERS",
  retailer: "RETAILER APPLICATION · SUBJECT TO REVIEW",
  investor: "REQUEST AN INVESTOR BRIEFING",
  contact: "CONTACT SHOPSURE",
};

export default function InquiryDialog({ kind, onClose }: { kind: Inquiry; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "prepared" | "sent" | "error">("idle");
  const [summary, setSummary] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const endpoint = site.formEndpoints[kind];
  const canSend = Boolean(endpoint);

  useEffect(() => {
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      controller.current?.abort();
      document.body.style.overflow = previous;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(
      [...new FormData(form).entries()].map(([key, value]) => [key, String(value).trim()]),
    );
    setValues(data);
    for (const input of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      "input:not([type=checkbox]), textarea",
    )) {
      if (input.required && !input.value.trim()) {
        input.setCustomValidity("Please enter your details.");
        input.reportValidity();
        return;
      }
    }
    const contact = form.elements.namedItem("contact") as HTMLInputElement;
    const phoneDigits = contact?.value.replace(/\D/g, "") || "";
    if (
      contact &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.value.trim()) &&
      !(
        /^\+?[\d\s()-]{7,22}$/.test(contact.value.trim()) &&
        phoneDigits.length >= 7 &&
        phoneDigits.length <= 15
      )
    ) {
      contact.setCustomValidity("Please enter a valid email address or phone number.");
      contact.reportValidity();
      return;
    }
    const content = [
      "ShopSure — " + labels[kind],
      "",
      ...Object.entries(data)
        .filter(([key]) => key !== "consent")
        .map(([key, value]) => `${key.replace(/_/g, " ")}: ${String(value).trim()}`),
      "",
      canSend
        ? "Prepared for ShopSure."
        : "UNSENT DRAFT. No details have been submitted. This is not an access or retailer approval.",
    ].join("\n");
    setSummary(content);
    if (!canSend) {
      setStatus("prepared");
      return;
    }
    setStatus("sending");
    controller.current = new AbortController();
    const timeout = window.setTimeout(() => controller.current?.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ inquiryType: kind, ...data }),
        signal: controller.current.signal,
      });
      if (!response.ok) throw new Error("Request not accepted");
      setStatus("sent");
    } catch {
      setStatus("error");
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([summary], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `shopsure-${kind}-draft.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopyStatus("Draft copied. Nothing has been sent.");
    } catch {
      setCopyStatus("Copy is unavailable in this browser. Use Download draft instead.");
    }
  }

  return (
    <dialog
      ref={dialog}
      className="inquiry-dialog"
      aria-labelledby="inquiry-title"
      aria-describedby="inquiry-description"
      onCancel={onClose}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button className="dialog-close" aria-label="Close inquiry" onClick={onClose}>
        ×
      </button>
      <p className="eyebrow">{labels[kind]}</p>
      <h2 id="inquiry-title">{titles[kind]}</h2>
      <p id="inquiry-description" className="dialog-intro">
        {canSend
          ? "Tell us a little about yourself. We’ll use these details to respond to your request."
          : "Online inquiries are not open yet. Prepare a copy of your details to keep for launch. Nothing you enter is sent or saved by this website."}
      </p>
      {status === "sent" ? (
        <div className="form-feedback" role="status">
          <h3>Your request was received.</h3>
          <p>
            {kind === "retailer"
              ? "This is an application, not approval. ShopSure will review your details."
              : "This confirms receipt of your inquiry, not app access or a confirmed appointment."}
          </p>
          <button className="button" onClick={onClose}>
            Back to ShopSure <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : status === "prepared" ? (
        <div className="draft-result">
          <div className="notice" role="status">
            <b>Your draft is ready — not submitted.</b>
            <p>
              Keep a copy. Early access and retailer approval are not confirmed by preparing a
              draft.
            </p>
          </div>
          <pre>{summary}</pre>
          <div className="dialog-actions">
            <button className="button" onClick={download}>
              Download draft <span aria-hidden="true">↓</span>
            </button>
            <button className="button button-outline" onClick={copy}>
              Copy details
            </button>
          </div>
          {site.contactEmail && (
            <a
              className="text-link"
              href={`mailto:${site.contactEmail}?subject=${encodeURIComponent(labels[kind])}&body=${encodeURIComponent(summary)}`}
            >
              Open an email draft <span aria-hidden="true">↗</span>
            </a>
          )}
          <p className="form-note" role="status">
            {copyStatus}
          </p>
          <button className="text-link" onClick={() => setStatus("idle")}>
            Edit my details
          </button>
        </div>
      ) : (
        <form
          onSubmit={submit}
          onInput={(e) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
              e.target.setCustomValidity("");
          }}
        >
          {kind === "retailer" && (
            <label>
              Business name
              <input
                name="business_name"
                defaultValue={values.business_name}
                autoComplete="organization"
                maxLength={120}
                required
              />
            </label>
          )}
          <label>
            {kind === "retailer" ? "Contact name" : "Your name"}
            <input
              name="name"
              defaultValue={values.name}
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
            />
          </label>
          <div className="form-row">
            {(kind === "customer" || kind === "retailer") && (
              <label>
                Town
                <select name="town" aria-label="Town" defaultValue={values.town || ""} required>
                  <option value="" disabled>
                    Select your town
                  </option>
                  {towns.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                  <option>Another town — future coverage</option>
                </select>
              </label>
            )}
            {kind === "retailer" && (
              <label>
                Fashion category
                <select
                  name="category"
                  aria-label="Fashion category"
                  defaultValue={values.category || ""}
                  required
                >
                  <option value="" disabled>
                    Select a category
                  </option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <label>
            {kind === "retailer" ? "Email address or phone number" : "Email address"}
            <input
              name={kind === "retailer" ? "contact" : "email"}
              defaultValue={values[kind === "retailer" ? "contact" : "email"]}
              type={kind === "retailer" ? "text" : "email"}
              autoComplete={kind === "retailer" ? "off" : "email"}
              maxLength={160}
              required
              onInput={(e) => e.currentTarget.setCustomValidity("")}
            />
          </label>
          {kind !== "customer" && (
            <label>
              {kind === "investor"
                ? "Organization and what you’d like to discuss"
                : "Anything else we should know?"}
              <textarea
                name="message"
                defaultValue={values.message}
                rows={3}
                maxLength={1800}
                required={kind === "investor" || kind === "contact"}
              />
            </label>
          )}
          <label className="consent">
            <input
              name="consent"
              type="checkbox"
              defaultChecked={Boolean(values.consent)}
              required
              value="acknowledged"
            />
            <span>
              {canSend
                ? "I agree to ShopSure using these details to respond to my inquiry."
                : "I understand this prepares an unsent draft, not a submitted request."}{" "}
              <a href="/privacy" target="_blank" rel="noreferrer">
                Privacy information
              </a>
              .
            </span>
          </label>
          {status === "error" && (
            <p className="form-error" role="alert">
              Your request could not be confirmed. Please check your connection and try again.
              Nothing has been marked as successfully received.
            </p>
          )}
          <button className="button form-submit" type="submit" disabled={status === "sending"}>
            {status === "sending"
              ? "Sending request…"
              : canSend
                ? kind === "retailer"
                  ? "Send my application"
                  : "Send my request"
                : "Prepare my request"}
            <span aria-hidden="true">↗</span>
          </button>
          <p className="form-note">
            {kind === "retailer"
              ? "Applications are reviewed before approval. Commercial terms will be shared during onboarding."
              : "No payment required. No order is placed here."}
          </p>
        </form>
      )}
    </dialog>
  );
}
