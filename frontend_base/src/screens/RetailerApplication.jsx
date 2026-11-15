// Existing native application controls retain keyboard/mobile pickers while shared policy validates the required age.
import {useCatalog} from '../studio/CatalogProvider';
import {configuration} from '../control/domain';
import React, { useState } from "react";
import { towns } from "../data/config";
import { validateApplication } from "../domain/retailerApplication";
export default function RetailerApplication({
  user,
  application,
  onBack,
  onSubmit,
  onStudio,
}) {
  const policy=configuration(useCatalog().smartState);
  const [step, setStep] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({
    name: application?.name || "",
    origin: application?.origin || "Harare",
    description: application?.description || "",
    documentType: "National identity document",
    dob: "",
    documentSelected: false,
    selfieChecked: false,
  });
  const field = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const locked = application && application.status !== "Changes requested";
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>← Back</button>
        <h1>Become a retailer</h1>
      </header>
      <div className="workflow-body">
        <section className="panel">
          <h2>You sell. ShopSure handles delivery.</h2>
          <p>
            Manage products, prices, stock and availability. ShopSure handles
            customer support, collection, packaging and delivery. You never need
            to contact the customer.
          </p>
        </section>
        <p className="demo-note">
          Demo application only. Identity checks and approval are simulated. Use
          fictional details and sample files only; files and date of birth are
          never saved or uploaded.
        </p>
        {locked ? (
          <>
            <section className="panel" role="status">
              <h2>
                {application.status === "Pending"
                  ? "Under review"
                  : application.status}
              </h2>
              <p>{application.name}</p>
              <p>
                {application.status === "Pending"
                  ? "Review target: 48 hours. Approval requires a ShopSure review; it is never automatic."
                  : application.status === 'Approved' ? "Demo administrator review recorded. Your Studio is available." : "Your application was reviewed. See the decision message in your notifications."}
              </p>
              <p>
                {application.documentStatus} · {application.identityStatus}
              </p>
            </section>
            {application.status === "Approved" && (
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onStudio(application);
                  } catch (e) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Open my Studio
              </button>
            )}
          </>
        ) : (
          <>
            {application && (
              <p role="status">
                Changes requested. Review your business details and repeat the
                sample verification steps.
              </p>
            )}
            <p className="text-sm font-bold">
              {
                [
                  "1 · Business details",
                  "2 · Identity document",
                  "3 · Identity and liveness",
                ][step]
              }
            </p>
            {step === 0 && (
              <>
                <label className="field">
                  Store name
                  <input
                    maxLength="70"
                    value={draft.name}
                    onChange={(e) => field("name", e.target.value)}
                  />
                </label>
                <label className="field">
                  Collection town
                  <select
                    value={draft.origin}
                    onChange={(e) => field("origin", e.target.value)}
                  >
                    {towns.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Store description
                  <textarea
                    maxLength="500"
                    value={draft.description}
                    onChange={(e) => field("description", e.target.value)}
                  />
                </label>
                <p>
                  ShopSure arranges collection from your store or an agreed
                  collection point. Make confirmed items available there;
                  ShopSure staff or authorized couriers handle packaging,
                  labeling and onward delivery.
                </p>
              </>
            )}
            {step === 1 && (
              <>
                <label className="field">
                  Accepted identity document
                  <select
                    value={draft.documentType}
                    onChange={(e) => field("documentType", e.target.value)}
                  >
                    <option>National identity document</option>
                    <option>Passport</option>
                  </select>
                </label>
                <label className="field">
                  Sample identity document (PDF, JPEG or PNG)
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={(e) => {
                      const f = e.target.files[0];
                      if (
                        f &&
                        (![
                          "application/pdf",
                          "image/jpeg",
                          "image/png",
                        ].includes(f.type) ||
                          f.size > 5 * 1024 * 1024)
                      ) {
                        setError(
                          "Choose a sample PDF, JPEG or PNG up to 5 MB.",
                        );
                        field("documentSelected", false);
                      } else {
                        setError("");
                        field("documentSelected", !!f);
                      }
                    }}
                  />
                </label>
                <button
                  className="secondary"
                  onClick={() => field("documentSelected", true)}
                >
                  Use fictional document fixture
                </button>
                {draft.documentSelected && (
                  <p role="status">
                    Sample document selected · mock check only
                  </p>
                )}
                <label className="field">
                  Date of birth on sample identity document
                  <input
                    type="date"
                    value={draft.dob}
                    onChange={(e) => field("dob", e.target.value)}
                  />
                </label>
                <p>
                  Adulthood (18+) is checked from the document date of birth. A
                  face does not determine age.
                </p>
                <label className="field">
                  Sample business document (optional)
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                  />
                </label>
              </>
            )}
            {step === 2 && (
              <section className="panel">
                <h2>Identity matching and liveness</h2>
                <p>
                  A future secure service will compare a selfie with the
                  accepted identity document and check liveness. This demo
                  performs no biometric processing and captures no camera image.
                </p>
                <button
                  className="secondary"
                  onClick={() => field("selfieChecked", true)}
                >
                  Simulate identity and liveness check
                </button>
                {draft.selfieChecked && (
                  <p role="status">Mock identity/liveness check complete</p>
                )}
              </section>
            )}
            {step > 0 && (
              <button className="secondary" onClick={() => setStep(step - 1)}>
                Previous step
              </button>
            )}
            {step < 2 ? (
              <button
                className="primary"
                onClick={() => {
                  if (step === 0 && !draft.name.trim()) {
                    setError("Enter a store name.");
                    return;
                  }
                  setError("");
                  setStep(step + 1);
                }}
              >
                Continue application
              </button>
            ) : (
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const safe = validateApplication(draft, new Date(), policy.minimumAge);
                    await onSubmit(safe);
                    setDraft((d) => ({
                      ...d,
                      dob: "",
                      documentSelected: false,
                      selfieChecked: false,
                    }));
                    setError("");
                  } catch (e) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Submit demo application
              </button>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
