import FeedbackToast from "./FeedbackToast";
import FashionIcon from "./FashionIcon";
import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BatteryFull,
  Wifi,
  Signal,
  X,
  Shirt,
  Footprints,
  Gem,
  ShoppingBag,
  Heart,
  CheckCircle2,
} from "lucide-react";

export const tap = {
  whileTap: { scale: 0.94 },
  transition: { type: "spring", stiffness: 500, damping: 27 },
};

export function StatusBar() {
  return (
    <div className="status-bar flex items-center justify-between px-[23px] shrink-0">
      <span className="text-[15px] tracking-[-.025em] font-bold">
        9:41{" "}
        <span className="ml-2 text-[10px] text-brand-700 font-extrabold">
          DEMO
        </span>
      </span>
      <div className="flex items-center gap-[5px]">
        <Signal size={15} strokeWidth={2.8} fill="currentColor" />
        <Wifi size={16} strokeWidth={2.7} fill="currentColor" />
        <BatteryFull size={18} strokeWidth={2.7} />
        <span className="font-semibold text-[14px]">100%</span>
      </div>
    </div>
  );
}

export function CategoryIcon({ name, size = 28, ...props }) {
  return <FashionIcon category={name} size={size} {...props} />;
}

export function Badge({ children, type = "sale" }) {
  return (
    <span
      className={`inline-flex items-center rounded-[5px] px-2 py-[3px] text-[10px] font-bold leading-none ${type === "sale" ? "bg-brand-600 text-white" : "bg-[#a9f2c3] text-[#0f5530]"}`}
    >
      {children}
    </span>
  );
}

export function TopButton({
  icon: Icon,
  onClick,
  label,
  badge = 0,
  className = "",
}) {
  return (
    <motion.button
      {...tap}
      aria-label={label}
      title={label}
      className={`relative grid place-items-center w-10 h-10 shrink-0 rounded-full hover:bg-[#f0f5f1] transition-colors ${className}`}
      onClick={onClick}
    >
      <Icon size={23} strokeWidth={2.05} />
      {badge > 0 && (
        <motion.span
          key={badge}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute -top-0.5 -right-0.5 bg-[#fd4260] text-white text-[10px] min-w-[17px] h-[17px] px-1 rounded-full grid place-items-center font-bold"
        >
          {badge > 9 ? "9+" : badge}
        </motion.span>
      )}
    </motion.button>
  );
}

export function Sheet({ open, onClose, title, children, className = "" }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const focusable = () =>
      Array.from(
        dialog.current?.querySelectorAll(
          'button:not(:disabled),input,textarea,select,[tabindex="0"]',
        ) || [],
      ).filter((el) => !el.disabled && el.getClientRects().length);
    const timer = setTimeout(() => focusable()[0]?.focus(), 80);
    const trap = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const elements = focusable(),
          first = elements[0],
          last = elements.at(-1);
        if (!dialog.current?.contains(document.activeElement)) {
          e.preventDefault();
          first?.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", trap, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", trap, true);
      previous?.isConnected && previous.focus();
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-[70] flex items-end justify-center overflow-hidden">
          <motion.button
            aria-label="Close dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#051b11]/45 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.section
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label={title || "Dialog"}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 35 }}
            className={`relative bg-white w-full rounded-t-[28px] px-5 pt-3 pb-[32px] max-h-[83%] overflow-y-auto sheet-shadow ${className}`}
          >
            <div className="w-10 h-1 bg-[#dce1dd] rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-[19px] text-ink">{title}</h3>
              <button
                className="rounded-full bg-mist w-8 h-8 grid place-items-center"
                onClick={onClose}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Toast({ message }) {
  return (
    <AnimatePresence mode="wait">
      {message && (
        <FeedbackToast
          key={message.id}
          feedback={{ title: message.text, severity: "success" }}
          className="absolute left-5 right-5 bottom-[99px] z-[85] bg-[#143d2a] text-white text-[12px] px-4 py-3 flex items-center gap-2.5 rounded-2xl shadow-float pointer-events-none"
          motionProps={{
            initial: { y: 35, opacity: 0, scale: 0.95 },
            animate: { y: 0, opacity: 1, scale: 1 },
            exit: { y: 18, opacity: 0, scale: 0.95 },
            transition: { type: "spring", stiffness: 350, damping: 28 },
          }}
        />
      )}
    </AnimatePresence>
  );
}

export function ScreenHeading({ eyebrow, title, description }) {
  return (
    <div className="px-5 pt-2 pb-4">
      {eyebrow && (
        <div className="text-[10px] text-brand-700 font-extrabold tracking-[.19em] uppercase mb-1">
          {eyebrow}
        </div>
      )}
      <h1 className="font-black text-[26px] leading-tight tracking-tight">
        {title}
      </h1>
      {description && (
        <p className="text-subtle text-[12px] mt-1.5 leading-5">
          {description}
        </p>
      )}
    </div>
  );
}
