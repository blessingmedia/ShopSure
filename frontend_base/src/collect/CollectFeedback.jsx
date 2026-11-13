import FeedbackToast from "../components/FeedbackToast";
import React, { useEffect, useId, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import { TriangleAlert, WifiOff, LoaderCircle } from "lucide-react";
import { Button } from "./CollectUI";
export default function CollectFeedback({ feedback, onClose, onAction }) {
  const dialog = useRef(null),
    title = useId(),
    description = useId();
  useEffect(() => {
    if (feedback?.kind !== "toast") return;
    const timer = setTimeout(
      onClose,
      feedback.severity === "success" ? 4500 : 9000,
    );
    return () => clearTimeout(timer);
  }, [feedback]);
  useEffect(() => {
    if (feedback?.kind !== "dialog") return;
    const previous = document.activeElement;
    dialog.current.showModal();
    return () => {
      dialog.current?.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [feedback]);
  return (
    <>
      <div className="cl-feedback-layer">
        <AnimatePresence initial={false}>
          {feedback?.kind === "toast" && (
            <FeedbackToast
              key="operational-feedback"
              feedback={feedback}
              onClose={onClose}
              className={`cl-toast ${feedback.severity === "success" ? "cl-toast-success" : ""}`}
            />
          )}
        </AnimatePresence>
      </div>
      {feedback?.kind === "dialog" && (
        <dialog
          ref={dialog}
          className="cl-dialog"
          aria-labelledby={title}
          aria-describedby={description}
          onCancel={(e) => {
            e.preventDefault();
            onClose();
          }}
        >
          <div className="cl-dialog-heading">
            <TriangleAlert size={27} />
            <h2 id={title}>{feedback.title}</h2>
          </div>
          <p id={description}>{feedback.body}</p>
          {feedback.actionLabel && (
            <Button onClick={onAction}>{feedback.actionLabel}</Button>
          )}
          <Button secondary onClick={onClose}>
            Close
          </Button>
        </dialog>
      )}
    </>
  );
}
export function OperationalBanner({ children, busy = false, offline = false }) {
  return (
    <div
      className={`cl-operational-banner ${busy ? "cl-banner-saving" : ""}`}
      role="status"
    >
      {busy ? (
        <LoaderCircle size={18} className="cl-spin" />
      ) : offline ? (
        <WifiOff size={19} />
      ) : (
        <TriangleAlert size={19} />
      )}
      <span>{children}</span>
    </div>
  );
}
