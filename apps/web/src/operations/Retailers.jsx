import { configuration } from "../control/domain";
import React, { useEffect, useState } from "react";
import {
  Store,
  Package,
  UserPlus,
  FileCheck,
  ShieldCheck,
  MapPin,
  Tag,
  Layers,
} from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  Badge,
  Card,
  Field,
  Modal,
  Confirm,
  Timeline,
  SearchInput,
  Empty,
  Table,
  date,
  money,
} from "./OperationsUI";
import { reviewChecks, reviewRetailer } from "./domain";
import { mediaUrl } from "../studio/domain";
export default function Retailers() {
  const { s, operations, user, go, id, query, run, review, busy } =
      useOperations(),
    [tab, setTab] = useState(query.get("tab") || "applications"),
    [q, setQ] = useState(""),
    [checks, setChecks] = useState({}),
    [notes, setNotes] = useState(""),
    [reason, setReason] = useState(""),
    [decision, setDecision] = useState(null),
    [history, setHistory] = useState(false),
    [preview, setPreview] = useState(null),
    [mobile, setMobile] = useState(
      () => matchMedia("(max-width:767px)").matches,
    );
  useEffect(() => {
    const media = matchMedia("(max-width:767px)"),
      change = () => setMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const applications = operations.retailers.filter(
    (r) =>
      (!q ||
        `${r.name} ${r.origin || ""}`
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (!query.get("status") || r.status === query.get("status")),
  );
  const selected =
    operations.retailers.find((r) => r.id === id) ||
    (!id
      ? applications.find((r) => r.status !== "Approved") || applications[0]
      : null);
  const draftKey = "shopsure-ops-review-" + selected?.id;
  useEffect(() => {
    let draft;
    try {
      draft = JSON.parse(sessionStorage.getItem(draftKey));
    } catch {}
    setChecks(draft?.checks || selected?.reviewChecks || {});
    setNotes(draft?.notes ?? selected?.reviewNotes ?? "");
    setReason("");
  }, [selected?.id]);
  const changeNotes = (value) => {
    setNotes(value);
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ notes: value, checks }),
      );
    } catch {}
  };
  const changeChecks = (value) => {
    setChecks(value);
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ notes, checks: value }),
      );
    } catch {}
  };
  useEffect(
    () => setTab(query.get("tab") || "applications"),
    [query.get("tab")],
  );
  function switchTab(t) {
    setTab(t);
    go(`retailers?tab=${t}`);
  }
  const detail = selected ? (
    <>
      <div className="op-detail-summary">
        <h2>{selected.name}</h2>
        <Badge>{selected.status}</Badge>
      </div>
      <p className="op-muted">
        Retailer application · Submitted {date(selected.submittedAt)} · Review
        target: 48 hours
      </p>
      <div className="op-business-meta">
        <div>
          <MapPin size={22} />
          <span>
            Location<strong>{selected.origin || "Not submitted"}</strong>
          </span>
        </div>
        <div>
          <Tag size={22} />
          <span>
            Business category
            <strong>{selected.category || "Fashion (demo)"}</strong>
          </span>
        </div>
        <div>
          <Layers size={22} />
          <span>
            Proposed categories
            <strong>
              {selected.categories?.join(", ") || "Not submitted"}
            </strong>
          </span>
        </div>
      </div>
      <h3>Business documents</h3>
      <p className="op-muted">
        Demo evidence only. No real identity files are stored.
      </p>
      <div className="op-documents">
        {[
          ["Identity document", selected.documentStatus],
          ["Identity & liveness", selected.identityStatus],
          ["Age eligibility (18+)", selected.adultStatus],
        ].map(([title, status]) => (
          <button key={title} onClick={() => setPreview({ title, status })}>
            <span className="op-document-art">
              <FileCheck size={35} strokeWidth={1.2} />
              <small>{status ? "DEMO CHECK" : "NOT SUBMITTED"}</small>
            </span>
            <strong>{title}</strong>
            <small>{status || "More information required"}</small>
          </button>
        ))}
      </div>
      <h3>Verification checklist</h3>
      <div className="op-checks">
        {Object.entries(reviewChecks).map(([key, title]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={!!checks[key]}
              onChange={(e) =>
                changeChecks({ ...checks, [key]: e.target.checked })
              }
              disabled={["Approved", "Rejected"].includes(selected.status)}
            />
            <span>{title}</span>
          </label>
        ))}
      </div>
      <div className="op-banner">
        <ShieldCheck size={19} />
        <span>
          Identity and age checks are simulated. Approval grants only the
          approved retailer’s Studio scope.
        </span>
      </div>
      <Field label="Internal review notes">
        <textarea
          maxLength={500}
          placeholder="Add review notes visible to Operations only…"
          value={notes}
          onChange={(e) => changeNotes(e.target.value)}
        />
        <small>{notes.length} / 500</small>
      </Field>
      <div className="op-actions op-decision-actions">
        <button className="op-text-button" onClick={() => setHistory(true)}>
          Review history
        </button>
        {!["Approved", "Rejected"].includes(selected.status) && (
          <>
            <button
              className="op-button"
              onClick={() => setDecision("Changes requested")}
            >
              Request more information
            </button>
            <button
              className="op-button danger"
              onClick={() => setDecision("Rejected")}
            >
              Reject
            </button>
            <button
              className="op-button primary"
              disabled={
                !Object.keys(reviewChecks).every((k) => checks[k]) || busy
              }
              onClick={() => setDecision("Approved")}
            >
              Approve retailer
            </button>
          </>
        )}
      </div>
    </>
  ) : (
    <Empty title="Application not found" />
  );
  return (
    <>
      <div className="op-tabs" role="tablist" aria-label="Partner approvals">
        {[
          ["applications", "Retailer applications", Store],
          ["products", "Product reviews", Package],
          ["invitations", "Staff invitations", UserPlus],
        ].map(([key, title, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() =>
              key === "invitations" ? go("invitations") : switchTab(key)
            }
          >
            <Icon size={20} />
            {title}
          </button>
        ))}
      </div>
      {tab === "products" ? (
        <Card title="Product reviews">
          <Table
            rows={s.catalog.filter((p) =>
              ["Submitted for Review", "Changes Required", "Rejected"].includes(
                p.status,
              ),
            )}
            columns={[
              {
                key: "title",
                title: "Product",
                value: (p) => p.name,
                render: (p) => (
                  <span className="op-product-cell">
                    <img src={mediaUrl(p.images?.[0] || p.image)} alt="" />
                    {p.name}
                  </span>
                ),
              },
              { key: "category", title: "Category", value: (p) => p.category },
              {
                key: "retailer",
                title: "Retailer",
                value: (p) => s.stores[p.sellerId]?.name || p.sellerId,
              },
              {
                key: "price",
                title: "Price",
                value: (p) => money(p.priceCents),
              },
              {
                key: "status",
                title: "Status",
                value: (p) => p.status,
                render: (p) => <Badge>{p.status}</Badge>,
              },
              {
                key: "date",
                title: "Submitted",
                value: (p) => date(p.updatedAt || p.createdAt),
              },
            ]}
            onOpen={(p) => setPreview({ product: p })}
          />
        </Card>
      ) : (
        <div className="op-approval-grid">
          <Card title="Retailer applications">
            <p className="op-muted">
              Businesses applying to become ShopSure retailers. Review target:{" "}
              {configuration(s).reviewHours} hours.
            </p>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search business name or town…"
              name="Search applications"
            />
            <div className="op-applications">
              <div className="op-application-head">
                <span>Business name</span>
                <span>Town</span>
                <span>Status</span>
              </div>
              {applications.map((r) => (
                <button
                  className={selected?.id === r.id ? "selected" : ""}
                  key={r.id}
                  onClick={() => go(`retailers/${r.id}`)}
                >
                  <strong>
                    {r.name}
                    <small>{date(r.submittedAt)}</small>
                  </strong>
                  <span>{r.origin || "Not provided"}</span>
                  <Badge>{r.status}</Badge>
                </button>
              ))}
              {!applications.length && <Empty title="No applications match" />}
            </div>
          </Card>
          <Card
            className={`op-application-detail ${id ? "has-selection" : ""}`}
          >
            {detail}
          </Card>
        </div>
      )}
      {id && mobile && tab === "applications" && (
        <div className="op-mobile-detail">
          <Modal title="Retailer application" onClose={() => go("retailers")}>
            {detail}
          </Modal>
        </div>
      )}
      {decision && (
        <Confirm
          title={`${decision === "Approved" ? "Approve retailer" : decision === "Rejected" ? "Reject application" : "Request more information"}?`}
          busy={busy}
          onClose={() => setDecision(null)}
          onConfirm={() => {
            run(async () => {
              const updated = reviewRetailer(
                user,
                selected,
                decision,
                checks,
                reason,
                notes,
                s,
              );
              await review(updated);
              sessionStorage.removeItem(draftKey);
              setDecision(null);
            }, "Application decision saved");
          }}
        >
          {decision !== "Approved" && (
            <Field label="Message to applicant">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                required
              />
            </Field>
          )}
          {selected?.name}.{" "}
          {decision === "Approved"
            ? "Confirm the completed demo eligibility review."
            : "Add an appropriate reason in the review notes before confirming."}
        </Confirm>
      )}
      {history && (
        <Modal title="Review history" onClose={() => setHistory(false)}>
          <Timeline events={selected?.history} />
        </Modal>
      )}
      {preview && (
        <Modal
          title={preview.product?.name || preview.title}
          onClose={() => setPreview(null)}
        >
          {preview.product ? (
            <ProductReview
              product={preview.product}
              onClose={() => setPreview(null)}
            />
          ) : (
            <>
              <FileCheck size={40} />
              <p>
                {preview.status ||
                  "This evidence was not submitted. Request more information before approval."}
              </p>
              <p className="op-footnote">
                This is a simulated onboarding result, not an authentic identity
                document or verified identity match.
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
function ProductReview({ product, onClose }) {
  const { s, user, run, catalog, busy } = useOperations(),
    [reason, setReason] = useState("");
  return (
    <>
      <img
        className="op-product-preview"
        src={mediaUrl(product.images?.[0] || product.image)}
        alt={product.name}
      />
      <p>{product.description}</p>
      <div className="op-detail-summary">
        <strong>{money(product.priceCents)}</strong>
        <Badge>{product.status}</Badge>
      </div>
      <p>{product.variants.map((v) => `${v.color} / ${v.size}`).join(" · ")}</p>
      <Field label="Review reason">
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
        />
      </Field>
      {product.status === "Submitted for Review" && (
        <div className="op-actions">
          <button
            className="op-button"
            disabled={!reason.trim() || busy}
            onClick={() =>
              run(async () => {
                await catalog.moderateProduct(
                  user,
                  product.id,
                  "Changes Required",
                  reason,
                );
                onClose();
              }, "Corrections requested")
            }
          >
            Request corrections
          </button>
          <button
            className="op-button danger"
            disabled={!reason.trim() || busy}
            onClick={() =>
              run(async () => {
                await catalog.moderateProduct(
                  user,
                  product.id,
                  "Rejected",
                  reason,
                );
                onClose();
              }, "Listing rejected")
            }
          >
            Reject listing
          </button>
          <button
            className="op-button primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await catalog.moderateProduct(
                  user,
                  product.id,
                  "Published",
                  reason,
                );
                onClose();
              }, "Listing approved for the shared catalog")
            }
          >
            Approve listing
          </button>
        </div>
      )}
    </>
  );
}
