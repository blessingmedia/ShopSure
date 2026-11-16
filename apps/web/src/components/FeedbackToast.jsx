import React from "react";
import { motion } from "framer-motion";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
// Shared renderer for the existing App Toast API and operational feedback.
export default function FeedbackToast({
  feedback,
  onClose,
  className,
  motionProps = {},
}) {
  const success = feedback.severity === "success";
  return (
    <motion.div
      initial={{ y: 8 }}
      animate={{ y: 0 }}
      exit={{ y: 4, opacity: 0 }}
      transition={{ duration: 0.18 }}
      {...motionProps}
      className={className}
      role={success ? "status" : "alert"}
      aria-live={success ? "polite" : "assertive"}
    >
      {success ? <CircleCheck size={24} /> : <TriangleAlert size={24} />}
      <div>
        <strong>{feedback.title}</strong>
        {feedback.body && <p>{feedback.body}</p>}
      </div>
      {onClose && (
        <button aria-label="Dismiss notification" onClick={onClose}>
          <X size={20} />
        </button>
      )}
    </motion.div>
  );
}
