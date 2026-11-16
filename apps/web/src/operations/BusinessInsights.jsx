import React from "react";
import {
  ArrowUpRight,
  Users,
  Activity,
  Wallet,
  ShoppingBag,
} from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  customerInsights,
  commerceInsights,
} from "../domain/customerAnalytics";
import { Card, money, date } from "./OperationsUI";
export function BusinessPulse() {
  const { s, go } = useOperations(),
    people = customerInsights(s, 30),
    commerce = commerceInsights(s, 30);
  return (
    <section
      className="op-business-pulse"
      aria-label="Customer and commerce summary"
    >
      <div>
        <h2>People. Orders. Growth.</h2>
        <span>Last 30 days · recorded activity</span>
      </div>
      <dl>
        <div>
          <dt>New signups</dt>
          <dd>{people.signups}</dd>
        </div>
        <div>
          <dt>Active shoppers</dt>
          <dd>{people.active}</dd>
        </div>
        <div>
          <dt>Order value</dt>
          <dd>{money(commerce.orderValueCents)}</dd>
        </div>
        <div>
          <dt>Net revenue</dt>
          <dd>
            {commerce.revenueCents === null
              ? "Not connected"
              : money(commerce.revenueCents)}
          </dd>
        </div>
      </dl>
      <button
        className="op-text-button"
        onClick={() => go("reports?category=customers")}
      >
        Explore insights
        <ArrowUpRight size={16} />
      </button>
    </section>
  );
}
export function BusinessInsights({ days = 30 }) {
  const { s } = useOperations(),
    people = customerInsights(s, days),
    commerce = commerceInsights(s, days);
  const metrics = [
    [
      "Customer signups",
      people.signups,
      "Unique demo registrations in this range",
      Users,
    ],
    [
      "Active shoppers",
      people.active,
      "Accounts with a recorded sign-in",
      Activity,
    ],
    [
      "Confirmed sales",
      commerce.sales === null ? "—" : commerce.sales,
      commerce.paymentFeed
        ? "Orders with captured payments"
        : "Payment feed not connected",
      ShoppingBag,
    ],
    [
      "Net revenue",
      commerce.revenueCents === null ? "—" : money(commerce.revenueCents),
      commerce.paymentFeed
        ? "Captured payments less recorded refunds"
        : "Order value is not payment revenue",
      Wallet,
    ],
  ];
  return (
    <>
      <div className="op-metrics">
        {metrics.map(([title, value, description, Icon]) => (
          <div key={title} className="op-card op-metric">
            <span className="op-metric-icon">
              <Icon size={24} />
            </span>
            <span>
              <strong>{value}</strong>
              <span>{title}</span>
              <small>{description}</small>
            </span>
          </div>
        ))}
      </div>
      <div className="op-growth-grid">
        <Card title="Retention, with context">
          <div className="op-retention-number">
            <strong>
              {people.churnPercent === null
                ? "Learning"
                : `${people.churnPercent}%`}
            </strong>
            <span>30-day sign-in inactivity</span>
          </div>
          <p className="op-muted">
            {people.eligible
              ? `${people.inactive} of ${people.eligible} accounts registered at least 30 days ago have not signed in during the past 30 days.`
              : "A registration cohort must be at least 30 days old before this measure is available."}
          </p>
          <p className="op-footnote">
            This is a churn proxy based on sign-in activity, not confirmed
            customer churn. Dormancy does not delete or disable an account.
          </p>
        </Card>
        <Card title="Commerce, without guesswork">
          <dl className="op-financial-lines">
            <div>
              <dt>Orders created</dt>
              <dd>{commerce.orders}</dd>
            </div>
            <div>
              <dt>Order value</dt>
              <dd>{money(commerce.orderValueCents)}</dd>
            </div>
            <div>
              <dt>Payment data</dt>
              <dd>
                {commerce.paymentFeed
                  ? "Recorded payment feed"
                  : "Not connected"}
              </dd>
            </div>
            <div>
              <dt>Activity tracking</dt>
              <dd>
                {people.startedAt
                  ? `Since ${date(people.startedAt)}`
                  : "Starts with the next customer sign-in"}
              </dd>
            </div>
          </dl>
          <p className="op-footnote">
            Demo activity is stored in the shared workspace, without names,
            passwords or raw contact details. Historical signups are not
            backfilled.
          </p>
        </Card>
      </div>
    </>
  );
}
