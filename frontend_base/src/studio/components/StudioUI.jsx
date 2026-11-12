import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  X,
  Plus,
  Upload,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Package,
  Truck,
  FileText,
  Clock,
} from "lucide-react";
import { mediaUrl } from "../domain";
import { readImageFiles } from "../persistence";
export function StudioImage({ image, alt, ...props }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  return failed ? (
    <div
      className="studio-image-fallback"
      role="img"
      aria-label={`${alt}: image unavailable`}
    >
      <Package size={24} />
      <span>Image unavailable</span>
    </div>
  ) : (
    <img
      {...props}
      src={mediaUrl(image)}
      alt={alt}
      onError={() => setFailed(true)}
      loading={props.loading || "lazy"}
    />
  );
}
export function Badge({ status }) {
  const warning = [
      "New",
      "Available",
      "Out of stock",
      "Low stock",
      "Changes Required",
    ].includes(status),
    neutral = ["Draft", "Archived", "Submitted for Review"].includes(status);
  const Icon = warning
    ? status === "Low stock"
      ? AlertTriangle
      : Package
    : neutral
      ? status === "Submitted for Review"
        ? Clock
        : FileText
      : status === "Ready for ShopSure collection"
        ? Truck
        : CheckCircle2;
  return (
    <span
      className={`studio-badge ${["Cancelled", "Unavailable", "Exception", "Stock issue", "Out of stock"].includes(status) ? "error" : warning ? "warning" : neutral ? "neutral" : ["Collected by ShopSure", "Completed"].includes(status) ? "success" : ""}`}
    >
      <Icon size={14} />
      {status === "New"
        ? "Awaiting confirmation"
        : status === "Available"
          ? "Availability confirmed"
          : status}
    </span>
  );
}
export function PageHeading({ title, description, action }) {
  return (
    <div className="studio-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`studio-panel ${className}`}>
      <div className="studio-section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function TextLink({ children, onClick, ...props }) {
  return (
    <button className="studio-text-link" onClick={onClick} {...props}>
      {children}
      <ChevronRight size={16} />
    </button>
  );
}
export function PrimaryButton({ children, icon: Icon = Plus, ...props }) {
  return (
    <button className="studio-primary" {...props}>
      {Icon && <Icon size={21} />}
      <span>{children}</span>
    </button>
  );
}
export function EmptyState({
  title = "Nothing here yet",
  description,
  action,
}) {
  return (
    <div className="studio-empty">
      <Package size={30} />
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Dialog({ title, onClose, children, className = "", anchor }) {
  const ref = useRef(null),
    trigger = useRef(null),
    reduced = useReducedMotion();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node.contains(document.activeElement))
      trigger.current = document.activeElement;
    node.showModal();
    // Native dialogs enter the browser top layer. Position them against the app
    // frame explicitly so the desktop phone preview behaves like mobile.
    const frame = node.closest('[data-workspace="studio"]');
    const position = () => {
      const bounds = frame?.getBoundingClientRect();
      const left = Math.max(0, bounds?.left || 0) + 12;
      const right =
        Math.min(window.innerWidth, bounds?.right || window.innerWidth) - 12;
      const top = Math.max(0, bounds?.top || 0) + 12;
      const bottom =
        Math.min(window.innerHeight, bounds?.bottom || window.innerHeight) - 12;
      node.style.width = `${Math.min(anchor ? 320 : 470, right - left)}px`;
      node.style.maxHeight = `${bottom - top}px`;
      const height = node.getBoundingClientRect().height;
      const rect = anchor?.getBoundingClientRect?.() || anchor;
      const y = rect
        ? rect.bottom + 6 + height <= bottom
          ? rect.bottom + 6
          : rect.top - height - 6
        : bottom - height;
      Object.assign(node.style, {
        left: `${rect ? Math.max(left, Math.min(rect.right - node.offsetWidth, right - node.offsetWidth)) : left + (right - left - node.offsetWidth) / 2}px`,
        top: `${Math.max(top, Math.min(y, bottom - height))}px`,
        bottom: "auto",
        right: "auto",
        margin: "0",
      });
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(node);
    if (frame) observer.observe(frame);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      if (node.open) node.close();
      queueMicrotask(() => {
        if (trigger.current?.isConnected) trigger.current.focus();
      });
    };
  }, [anchor]);
  return (
    <motion.dialog
      ref={ref}
      initial={reduced ? false : { y: 8, scale: 0.99 }}
      animate={{ y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 34 }}
      aria-label={title}
      className={`studio-dialog ${className}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="studio-dialog-heading">
        <h2>{title}</h2>
        <button
          className="studio-icon-button"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </motion.dialog>
  );
}
export function ImageUploader({
  images,
  onChange,
  label = "Product images",
  multiple = true,
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="studio-uploader">
      <span className="studio-field-label">{label}</span>
      <div className="studio-upload-grid">
        {images.map((image, index) => (
          <div key={image.slice(-50) + index}>
            <StudioImage image={image} alt={`Selected image ${index + 1}`} />
            <button
              type="button"
              aria-label={`Remove image ${index + 1}`}
              onClick={() => onChange(images.filter((_, i) => i !== index))}
            >
              <X size={15} />
            </button>
            {multiple && (
              <button
                type="button"
                className="studio-cover-choice"
                aria-pressed={index === 0}
                onClick={() =>
                  onChange([image, ...images.filter((_, i) => i !== index)])
                }
              >
                {index === 0 ? "Cover" : "Set cover"}
              </button>
            )}
          </div>
        ))}
      </div>
      <label className="studio-upload-button">
        <Upload size={18} />
        {busy ? "Reading images…" : multiple ? "Choose images" : "Choose image"}
        <input
          aria-label={label}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={multiple}
          disabled={busy}
          onChange={async (e) => {
            const files = [...e.target.files];
            e.target.value = "";
            if (!files.length) return;
            setBusy(true);
            setError("");
            try {
              const selected = await readImageFiles(files);
              if (multiple && images.length + selected.length > 6)
                throw Error("Use up to six images. Remove a photo first.");
              onChange(
                multiple ? [...images, ...selected] : selected.slice(0, 1),
              );
            } catch (error) {
              setError(error.message);
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <small>
        JPEG, PNG or WebP · up to 4 MB each. Saved on this device only.
      </small>
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
    </div>
  );
}
export function Field({ label, children, hint }) {
  const id = useId();
  return (
    <div className="studio-field">
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, {
        id,
        "aria-describedby": hint ? id + "-hint" : undefined,
      })}
      {hint && <small id={id + "-hint"}>{hint}</small>}
    </div>
  );
}
