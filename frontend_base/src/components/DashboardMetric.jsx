import React from "react";
import "./dashboard-metrics.css";
export default function DashboardMetric({
  value,
  label,
  icon: Icon,
  onClick,
  description,
  warning = false,
}) {
  const money = String(value).match(/^([A-Z]{2,3}\$)(.+)$/);
  const Element = onClick ? "button" : "div",
    long = String(value).length > 6,
    wide = String(value).length > 10 || (money && money[2].length > 6);
  return (
    <Element
      type={onClick ? "button" : undefined}
      className={`dashboard-metric ${long ? "dashboard-metric--text-value" : ""} ${wide ? "dashboard-metric--wide" : ""} ${warning ? "dashboard-metric--warning" : ""}`}
      onClick={onClick}
    >
      <div className="dashboard-metric__top">
        {money ? (
          <span className="dashboard-metric__amount">
            <span className="dashboard-metric__currency">{money[1]}</span>{" "}
            <strong className="dashboard-metric__value">{money[2]}</strong>
          </span>
        ) : (
          <strong className="dashboard-metric__value">{value}</strong>
        )}{" "}
        {Icon && (
          <Icon
            className="dashboard-metric__icon"
            size={22}
            strokeWidth={1.7}
            aria-hidden="true"
          />
        )}
      </div>{" "}
      <span className="dashboard-metric__label">{label}</span>
      {description && (
        <p className="dashboard-metric__description">{description}</p>
      )}
    </Element>
  );
}
