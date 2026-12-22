import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { requestJson } from "@shopsure/core/services/api-request.js";
import { toast, Toaster } from "sonner";
import { StaffAssignments } from "./StaffAssignments";
import {
  StaffInvitationIssue,
  StaffInvitationRedeem,
} from "./StaffInvitations";
import { SystemHealth } from "./SystemHealth";
import { SampleStockEditor } from "./SampleStockEditor";
import { SampleNameForm } from "./SampleNameForm";
import { RetailerApplicationReview } from "./RetailerApplicationReview";
import { PilotListingStatus, PilotProductReview } from "./PilotProductReview";
import { PilotFulfilment, PilotFulfilmentFilters } from "./PilotFulfilment";
import { PilotPickupCentres } from "./PilotPickupCentres";
import {
  PilotCollectionRates,
  collectionRatesPath,
} from "./PilotCollectionRates";
import { PilotOperatingPolicy } from "./PilotOperatingPolicy";
import { TrendsOutfitEditor } from "./TrendsOutfitEditor";
import { useRetryAfter } from "./useRetryAfter";
import { createRoot } from "react-dom/client";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowUpRight,
  ClipboardList,
  PackageCheck,
  Truck,
  CircleCheck,
  ShieldCheck,
} from "lucide-react";
import { Metrics, RecordList, Empty, Panel } from "../control/ControlUI";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import {
  WorkspaceShell,
  canReadPartnerDirectories,
  staffRoleLabels,
} from "./WorkspaceShell";
import { WorkspaceSettings } from "./WorkspaceSettings";
import { WorkspaceLogin, loginVariants } from "./WorkspaceLogin";
import { StaffVerificationError } from "./staff-verification";
import {
  resumeWorkspaceHandoff,
  startWorkspaceHandoff,
  workspaceFor,
  workspaceKey,
} from "./workspace-routing";
import "../styles.css";
import "../theme/primitives.css";

const apiOrigin = import.meta.env.VITE_API_BASE_URL;
const control = workspaceKey === "control";
const variant = loginVariants[control ? "control" : "operations"];
const { title, roles: accepted } = variant;
const staffSignIn = "/api/auth/staff/sign-in/email";
const staffRecovery = (step, body) =>
  api("/api/auth/staff/email-recovery" + (step ? "/" + step : ""), body);
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const auditDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

class WorkspaceUnavailable extends Error {
  retryable = true;
}

async function api(path, body, captchaToken) {
  if (!apiOrigin)
    throw new WorkspaceUnavailable(
      "The ShopSure API address has not been configured.",
    );
  try {
    return await requestJson(new URL(path, apiOrigin).href, {
      credentials: "include",
      ...(body !== undefined && {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-ShopSure-Request": "1",
          ...(captchaToken && { "X-Captcha-Response": captchaToken }),
        },
        body: JSON.stringify(body),
      }),
    });
  } catch (failure) {
    if (failure.status === 401 && path === "/api/me") return null;
    if (failure.status === 403 && path === "/api/me") return { role: null };
    const error = { error: failure.code, code: failure.code };
    if (
      path === staffSignIn &&
      ["MISSING_RESPONSE", "VERIFICATION_FAILED", "UNKNOWN_ERROR"].includes(
        error.code,
      )
    )
      throw new StaffVerificationError();
    if (
      (failure.status === 0 || failure.status >= 500) &&
      (path === "/api/me" || path === staffSignIn)
    )
      throw new WorkspaceUnavailable(
        "ShopSure is temporarily unavailable. Please retry.",
      );
    if (error.error === "invalid_pickup_code")
      throw new Error("Check the pickup code and try again.");
    if (path === "/api/staff/account" && error.error === "invalid_input")
      throw new Error("Enter a display name between 1 and 80 characters.");
    if (error.error === "demo_order_stage_conflict")
      throw new Error("This demo order has changed. Refresh and try again.");
    if (error.error === "pilot_product_changed")
      throw new Error("This listing has changed. Reload it before reviewing.");
    if (error.error === "invalid_demo_collection_code")
      throw new Error("The collection code is incorrect or expired.");
    if (error.error === "demo_order_already_collected")
      throw new Error("This demo order has already been collected.");
    if (error.error === "demo_operator_exists")
      throw new Error(
        "The demo pickup operator account already exists. Its password was not changed.",
      );
    if (error.error === "demo_pickup_site_unavailable")
      throw new Error("The Avondale sample pickup centre is unavailable.");
    if (
      path === staffSignIn &&
      failure.status >= 400 &&
      failure.status < 500 &&
      failure.status !== 429
    ) {
      throw new Error("The email or password was not accepted.");
    }
    throw failure;
  }
}

function Region(props) {
  // A new endpoint must never render the previous endpoint's response.
  return <RegionRequest key={props.path} {...props} />;
}

function RegionRequest({ heading, path, children, version, summary, toolbar }) {
  const [request, setRequest] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    api(path).then(
      (data) => {
        if (current) setRequest({ data });
      },
      (error) => {
        if (current) setRequest({ error: error.message });
      },
    );
    return () => {
      current = false;
    };
  }, [path, version, retry]);
  const refresh = () => {
    setRequest({ loading: true });
    setRetry((value) => value + 1);
  };
  return (
    <>
      {request.data && summary?.(request.data)}
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {heading}
          </CardTitle>
        </CardHeader>
        <CardContent className="staff-record-content">
          {toolbar}
          {request.loading && (
            <div role="status">
              <span className="sr-only">Loading {heading}</span>
              <Skeleton className="h-12 w-full" />
            </div>
          )}
          {request.error && (
            <div className="staff-record-message">
              <p role="status">{request.error}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={refresh}
              >
                Retry
              </Button>
            </div>
          )}
          {Array.isArray(request.data) && request.data.length === 0 && (
            <div className="staff-record-message">
              <Empty
                title={`No ${heading.toLowerCase()} to display`}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={refresh}
                  >
                    Refresh
                  </Button>
                }
              >
                New records will appear here as they are recorded.
              </Empty>
            </div>
          )}
          {request.data &&
            (!Array.isArray(request.data) || request.data.length > 0) &&
            children(request.data, refresh, (update) =>
              setRequest((current) => ({
                ...current,
                data: update(current.data),
              })),
            )}
        </CardContent>
      </Card>
    </>
  );
}

function Order({ order, role, updated }) {
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const action =
    role === "retailer" && order.status === "paid"
      ? ["pack", "Mark packed"]
      : role === "pickup_operator" && order.status === "packed"
        ? ["ready", "Ready for pickup"]
        : role === "pickup_operator" && order.status === "ready_for_pickup"
          ? ["release", "Release pickup"]
          : null;
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setFailure("");
    try {
      await api(`/api/orders/${order.id}/fulfillment`, {
        action: action[0],
        ...(action[0] === "release" && { code: code.trim().toUpperCase() }),
      });
      updated();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <li className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <div className="staff-order-summary">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{order.id.slice(0, 8)}</span>
          <Badge
            variant={
              ["paid", "released"].includes(order.status)
                ? "success-light"
                : "secondary"
            }
          >
            {order.status.replaceAll("_", " ")}
          </Badge>
        </div>
        <span className="font-medium tabular-nums">
          {money.format(order.total_minor / 100)}
        </span>
      </div>
      <ul className="flex flex-col gap-1 text-muted-foreground">
        {order.items?.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.name}
            {item.size ? ` · ${item.size}` : ""}
            {item.colour ? ` · Colour ${item.colour}` : ""}
          </li>
        ))}
      </ul>
      {action && (
        <form onSubmit={submit} className="staff-order-actions">
          {action[0] === "release" && (
            <label className="flex flex-col gap-1 text-xs">
              Pickup code
              <Input
                required
                pattern="[A-Fa-f0-9]{16}"
                maxLength={16}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          )}
          <Button type="submit" size="sm" disabled={pending}>
            {action[1]}
          </Button>
        </form>
      )}
      {failure && (
        <p role="status" className="text-destructive">
          {failure}
        </p>
      )}
    </li>
  );
}

function WorkspaceStartup({ title, error, onRetry }) {
  const problem = useRef(null);
  useEffect(() => {
    if (error) problem.current?.focus();
  }, [error]);
  return (
    <main className="staff-session-gate" aria-labelledby="staff-session-title">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 id="staff-session-title">{title}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {error ? (
            <>
              <p ref={problem} role="alert" tabIndex={-1}>
                {error.message}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="justify-self-start"
                onClick={onRetry}
              >
                Retry
              </Button>
            </>
          ) : (
            <div className="grid gap-3" role="status">
              <span>Opening workspace…</span>
              <Skeleton className="h-8 w-full" />
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function Workspace() {
  const [account, setAccount] = useState(undefined);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [sessionError, setSessionError] = useState(null);
  const [redirecting, setRedirecting] = useState(false);
  const loadAccount = useCallback(async () => {
    const result = await api("/api/me");
    const destination = workspaceFor(result?.role);
    if (destination && destination !== workspaceKey) {
      setRedirecting(true);
      startWorkspaceHandoff(destination);
      return true;
    }
    setAccount(result);
    return Boolean(result);
  }, []);
  const refresh = useCallback(async () => {
    setSessionError(null);
    setRedirecting(false);
    try {
      if (!(await resumeWorkspaceHandoff(api))) await loadAccount();
    } catch (error) {
      setSessionError(error);
    }
  }, [loadAccount]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function signIn(credentials, token) {
    await api(staffSignIn, credentials, token);
    if (!(await loadAccount()))
      throw new Error(
        "Your browser did not retain the session. Open this workspace in a browser that supports partitioned cookies.",
      );
  }

  async function signOut() {
    setBusy(true);
    try {
      await api("/api/auth/sign-out", {});
      setAccount(null);
      setProblem("");
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (account === undefined || redirecting)
    return (
      <WorkspaceStartup title={title} error={sessionError} onRetry={refresh} />
    );

  if (!account) {
    if (!control && window.location.pathname === "/staff-invitation")
      return <StaffInvitationRedeem request={api} />;
    return (
      <WorkspaceLogin
        variant={variant}
        onSignIn={signIn}
        onRecovery={staffRecovery}
      />
    );
  }

  if (!accepted.includes(account.role)) {
    return (
      <main className="mx-auto grid max-w-lg gap-4 p-6">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p role="status">
          This account does not have access to this workspace.
        </p>
        {problem && <p role="alert">{problem}</p>}
        <Button type="button" disabled={busy} onClick={signOut}>
          Sign out
        </Button>
      </main>
    );
  }

  const orderRegion = (section, navigate) => (
    <Region
      heading={
        pilotFulfilment
          ? section === "shipments"
            ? "Payment checkout shipments"
            : "Payment checkout orders"
          : section === "shipments"
            ? "Fulfillment orders"
            : "Orders"
      }
      path="/api/orders"
      version={version}
      summary={
        section === "" && control
          ? (orders) => (
              <>
                {orderMetrics(orders, pilotFulfilment)}
                <OverviewLinks
                  navigate={navigate}
                  title="Security & access"
                  icon={ShieldCheck}
                  links={[
                    ["Role assignments", "/roles"],
                    ["Audit logs", "/audit"],
                    ["System health", "/health"],
                  ]}
                />
              </>
            )
          : section === "" || section === "reports"
            ? (orders) => orderMetrics(orders, pilotFulfilment)
            : undefined
      }
    >
      {(orders, refreshOrders) => {
        const rows =
          section === "shipments"
            ? orders.filter((order) => fulfillmentStatuses.has(order.status))
            : orders;
        return rows.length ? (
          <ul className="flex flex-col gap-3">
            {rows.map((order) => (
              <Order
                key={order.id}
                order={order}
                role={account.role}
                updated={refreshOrders}
              />
            ))}
          </ul>
        ) : (
          <div className="staff-record-message">
            <Empty
              title={
                pilotFulfilment
                  ? "No payment checkout shipments"
                  : "No orders in fulfillment"
              }
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={refreshOrders}
                >
                  Refresh
                </Button>
              }
            >
              Packed orders will appear here.
            </Empty>
          </div>
        );
      }}
    </Region>
  );

  const auditRegion = (
    <Region heading="Audit events" path="/api/admin/audit" version={version}>
      {(events) => (
        <RecordList rows={events} columns={auditColumns} label="Audit events" />
      )}
    </Region>
  );

  const pilotFulfilment =
    account.pilot_fulfilment === true &&
    ["admin", "superadmin", "pickup_operator"].includes(account.role);
  const pilotOrders = pilotFulfilment && (
    <Region
      heading="No-payment fulfilment"
      path="/api/pilot/fulfilment"
      version={version}
    >
      {({ orders, couriers, shift, team }, refreshOrders) => (
        <PilotFulfilment
          orders={orders}
          couriers={couriers}
          role={account.role}
          save={api}
          shift={shift}
          team={team}
          refresh={
            shift
              ? () => {
                  refreshOrders();
                  setVersion((value) => value + 1);
                }
              : refreshOrders
          }
        />
      )}
    </Region>
  );

  return (
    <WorkspaceShell
      workspace={workspaceKey}
      title={title}
      role={account.role}
      pilotFulfilment={pilotFulfilment}
      catalogue={account.pilot_catalogue === true}
      trendsOutfitEditor={account.trends_outfit_editor === true}
      isolatedFixtures={account.isolated_staff_fixtures === true}
      onRefresh={() => setVersion((value) => value + 1)}
      onSignOut={signOut}
      busy={busy}
      problem={problem}
    >
      {(section, heading, navigate) => {
        if (section === null)
          return (
            <Card>
              <CardContent>
                <Empty title="Page not found">
                  Choose a section from the workspace navigation.
                </Empty>
              </CardContent>
            </Card>
          );
        if (section === "")
          return (
            <div className="staff-overview-grid">
              {orderRegion(section, navigate)}
              {canReadPartnerDirectories(account.role) && (
                <OverviewCounts
                  version={version}
                  isolatedFixtures={account.isolated_staff_fixtures === true}
                />
              )}
              {pilotOrders}
              {control ? (
                auditRegion
              ) : (
                <OverviewLinks
                  navigate={navigate}
                  title="Fulfillment tools"
                  icon={ClipboardList}
                  links={[
                    ["Review orders", "/orders"],
                    ["Follow pickup fulfillment", "/shipments"],
                    ...(canReadPartnerDirectories(account.role)
                      ? [
                          ["Retailers", "/retailers"],
                          ["Pickup centres", "/centres"],
                        ]
                      : []),
                  ]}
                />
              )}
            </div>
          );
        if (control && section === "health") {
          return (
            <Region
              heading="Current measurements"
              path="/api/admin/system-health"
              version={version}
            >
              {(data) => (
                <SystemHealth
                  data={data}
                  isolatedFixtures={account.isolated_staff_fixtures === true}
                />
              )}
            </Region>
          );
        }
        if (control && section === "audit")
          return <AuditDirectory version={version} />;
        if (section === "retailers")
          return (
            <div className="grid gap-6">
              {account.retailer_evidence === true ? (
                <RetailerEvidenceWorkspace
                  version={version}
                  onReviewed={() => setVersion((value) => value + 1)}
                />
              ) : (
                account.pilot_retailer === true &&
                [
                  [undefined, "Retailer applications"],
                  ["approved", "Approved retailers"],
                  ["suspended", "Suspended retailers"],
                ].map(([accessState, heading]) => (
                  <RetailerApplicationQueue
                    key={heading}
                    heading={heading}
                    accessState={accessState}
                    version={version}
                    onReviewed={() => setVersion((value) => value + 1)}
                  />
                ))
              )}
              <RetailerDirectory version={version} />
            </div>
          );
        if (
          section === "outfit-editor" &&
          !control &&
          account.role === "admin" &&
          account.trends_outfit_editor === true
        )
          return <TrendsOutfitEditor origin={apiOrigin} version={version} />;
        if (section === "catalogue")
          return (
            <div className="grid gap-6">
              {account.pilot_catalogue && account.pilot_taxonomy && (
                <Region
                  heading="Category requests"
                  path="/api/admin/classifications"
                  version={version}
                >
                  {(rows, refresh) => (
                    <div className="grid gap-3">
                      {rows.map((r) => (
                        <ClassificationReview
                          key={r.id}
                          request={r}
                          refresh={refresh}
                        />
                      ))}
                    </div>
                  )}
                </Region>
              )}
              {account.pilot_catalogue && <PilotListings version={version} />}
              {account.isolated_staff_fixtures === true && (
                <SampleCatalogue version={version} />
              )}
            </div>
          );
        if (section === "demo-orders")
          return (
            <DemoOrderDirectory
              version={version}
              pickup={account.role === "pickup_operator"}
            />
          );
        if (control && section === "roles")
          return (
            <div className="grid gap-4">
              <Region
                heading="Role assignments"
                path={controlDirectories.roles.path}
                version={version}
              >
                {(rows) => (
                  <RecordList
                    rows={rows}
                    columns={controlDirectories.roles.columns}
                    label="Role assignments"
                  />
                )}
              </Region>
              <Region
                heading={
                  account.staff_invitations
                    ? "Staff assignments"
                    : "Scoped staff assignments"
                }
                path="/api/admin/staff-access"
                version={version}
              >
                {(data, refresh, updateData) => (
                  <div className="grid gap-6">
                    <StaffAssignments
                      data={data}
                      governance={account.staff_invitations === true}
                      refresh={refresh}
                      save={(id, body) =>
                        api(
                          "/api/admin/staff-access/" + encodeURIComponent(id),
                          body,
                        )
                      }
                      read={() => api("/api/admin/staff-access")}
                      update={(assignment) =>
                        updateData((current) => ({
                          ...current,
                          assignments: assignment.revoked
                            ? current.assignments.filter(
                                ({ id }) => id !== assignment.id,
                              )
                            : current.assignments.map((row) =>
                                row.id === assignment.id ? assignment : row,
                              ),
                        }))
                      }
                    />
                    {account.staff_invitations === true && (
                      <StaffInvitationIssue
                        request={api}
                        centres={data.centres}
                      />
                    )}
                  </div>
                )}
              </Region>
              {account.isolated_staff_fixtures === true && <DemoOperatorForm />}
            </div>
          );
        if (section === "centres" && account.pilot_fulfilment) {
          return (
            <div className="grid gap-6">
              <section
                id="operations-pickup-centres"
                tabIndex={-1}
                aria-label={heading}
              >
                <Region
                  heading={heading}
                  path="/api/pilot/centres"
                  version={version}
                >
                  {({ centres }, refresh) => (
                    <div className="grid gap-6">
                      <PilotPickupCentres
                        centres={centres}
                        request={api}
                        refresh={refresh}
                      />
                      {account.operations_staff_invitations === true && (
                        <StaffInvitationIssue
                          request={api}
                          centres={centres.filter(({ active }) => active)}
                          fulfilmentOnly
                        />
                      )}
                    </div>
                  )}
                </Region>
              </section>
              {account.pilot_collection_rates === true && (
                <Region
                  heading="Collection shipping"
                  path={collectionRatesPath}
                  version={version}
                >
                  {(data, refresh, update) => (
                    <PilotCollectionRates
                      data={data}
                      update={update}
                      request={api}
                      refresh={refresh}
                      openDirectory={() =>
                        document
                          .getElementById("operations-pickup-centres")
                          ?.focus()
                      }
                    />
                  )}
                </Region>
              )}
            </div>
          );
        }
        const directory = (control ? controlDirectories : operatorDirectories)[
          section
        ];
        if (directory)
          return (
            <Region
              key={section}
              heading={heading}
              path={directory.path}
              version={version}
            >
              {(rows) => (
                <RecordList
                  rows={rows}
                  columns={directory.columns}
                  label={heading}
                />
              )}
            </Region>
          );
        if (section === "orders" || (!control && section === "shipments"))
          return (
            <div className="grid gap-6">
              {pilotFulfilment && account.pilot_fulfilment_search ? (
                <PilotFulfilmentQueue role={account.role} version={version} />
              ) : (
                pilotOrders
              )}
              {orderRegion(section, navigate)}
            </div>
          );
        if (!control && section === "reports")
          return orderRegion(section, navigate);
        if (section === "settings")
          return (
            <div className="grid gap-6">
              {!control && account.pilot_operating_policy && (
                <Region
                  heading="Pilot policy"
                  path="/api/admin/pilot-operating-policy"
                  version={version}
                >
                  {(policy, refresh) => (
                    <PilotOperatingPolicy
                      key={policy.revision}
                      policy={policy}
                      refresh={refresh}
                      save={(body) =>
                        api("/api/admin/pilot-operating-policy", body)
                      }
                    />
                  )}
                </Region>
              )}
              <WorkspaceSettings
                api={api}
                exchangeRates={control && account.exchange_rates === true}
                version={version}
                roleLabel={staffRoleLabels[account.role]}
                onSignOut={signOut}
                signingOut={busy}
              />
            </div>
          );
        return null;
      }}
    </WorkspaceShell>
  );
}

const fulfillmentStatuses = new Set(["packed", "ready_for_pickup"]);
const retailerColumns = [
  { key: "display_name", title: "Retailer" },
  {
    key: "pickup_site",
    title: "Pickup centre",
    render: (row) => row.pickup_site ?? "Unassigned",
  },
];

const sampleCatalogueColumns = [
  { key: "name", title: "Product" },
  { key: "retailer", title: "Retailer" },
  {
    key: "base_minor",
    title: "Base price",
    render: (row) => money.format(row.base_minor / 100),
  },
  {
    key: "markup_minor",
    title: "Published price if activated",
    render: (row) => money.format((row.base_minor + row.markup_minor) / 100),
  },
];

const pilotListingColumns = [
  { key: "name", title: "Product" },
  { key: "retailer", title: "Retailer" },
  {
    key: "active",
    title: "Status",
    render: (row) => <PilotListingStatus listing={row} />,
  },
];

import {
  Dialog as ReviewDialog,
  DialogContent as ReviewContent,
  DialogTitle as ReviewTitle,
  DialogDescription as ReviewDescription,
} from "@/components/ui/dialog";

function ClassificationReview({ request, refresh }) {
  const [terms, setTerms] = useState(null),
    [reason, setReason] = useState(""),
    [target, setTarget] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [open, setOpen] = useState(false);
  async function review() {
    setOpen(true);
    setError("");
    setTerms(null);
    try {
      setTerms(await api("/api/classifications"));
    } catch {
      setError("Could not load approved categories.");
    }
  }
  async function decide(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/classifications/" + request.id, {
        action,
        ...(action === "merge"
          ? { target }
          : action === "decline"
            ? { reason }
            : {}),
      });
      setOpen(false);
      refresh();
    } catch {
      setError(
        "Could not confirm this decision. Refresh the queue before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm">
        {request.parent} / {request.child}
      </span>
      <Button size="sm" variant="outline" onClick={review}>
        Review category
      </Button>
      <ReviewDialog
        open={open}
        onOpenChange={(next) => {
          if (!busy) setOpen(next);
        }}
      >
        <ReviewContent>
          <ReviewTitle>
            {request.parent} / {request.child}
          </ReviewTitle>
          <ReviewDescription>
            Approval makes this category available to all retailers. Linked
            products remain drafts until reviewed separately.
          </ReviewDescription>
          {error && (
            <div role="alert" className="grid gap-2 text-sm">
              <p>{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={terms ? refresh : review}
              >
                {terms ? "Refresh queue" : "Retry"}
              </Button>
            </div>
          )}
          {!terms && !error && <Skeleton />}
          {terms && (
            <>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => decide("approve")}
              >
                Approve new classification
              </Button>
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger size="sm" aria-label="Merge destination">
                  <SelectValue placeholder="Choose an existing classification" />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((t) => (
                    <SelectItem value={t.id} key={t.id}>
                      {t.parent} / {t.child}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !target}
                onClick={() => decide("merge")}
              >
                Merge into selection
              </Button>
              <Input
                aria-label="Reason for declining"
                placeholder="Explain what the retailer should change"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={400}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !reason.trim()}
                onClick={() => decide("decline")}
              >
                Decline with reason
              </Button>
            </>
          )}
        </ReviewContent>
      </ReviewDialog>
    </div>
  );
}
function PilotListings({ version }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  return (
    <div className="grid gap-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(input.trim());
        }}
      >
        <label className="grid gap-1 text-sm">
          Search by product or retailer
          <Input
            type="search"
            maxLength={120}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
        <Button type="submit" size="sm" variant="outline">
          Search
        </Button>
        {query && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setInput("");
              setQuery("");
            }}
          >
            Clear search
          </Button>
        )}
      </form>
      <Region
        heading="Product listings"
        path={`/api/admin/pilot-products?q=${encodeURIComponent(query)}`}
        version={version}
      >
        {(rows, refresh) => (
          <PilotListingControls rows={rows} refresh={refresh} />
        )}
      </Region>
    </div>
  );
}

function PilotListingControls({ rows, refresh }) {
  const [selected, select] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const listing = rows.find(({ id }) => id === selected);
  async function change() {
    if (lock.current || !listing) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      await api("/api/admin/pilot-products/" + listing.id + "/moderation", {
        blocked: !listing.blocked,
        expected_active: listing.active,
      });
      refresh();
    } catch {
      setError("Refresh to check the current listing status before retrying.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <div className="grid gap-4">
      <RecordList
        rows={rows}
        columns={pilotListingColumns}
        label="Pilot listings"
        selected={selected}
        onSelect={select}
        emptyAction={
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            Refresh listings
          </Button>
        }
      />
      {listing && (
        <div className="grid gap-2">
          <p className="text-sm">{listing.name}</p>
          {listing.blocked && (
            <p className="text-sm">
              Restoration returns the listing to draft for the retailer to
              publish again.
            </p>
          )}
          {error ? (
            <div className="grid gap-2">
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={refresh}
                >
                  Refresh listings
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(listing.review_state === "pending_review" ||
                (listing.active &&
                  (listing.review_revision ||
                    listing.review_required === false))) && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setReviewing(listing)}
                >
                  {listing.review_required === false
                    ? "Edit published listing"
                    : listing.active
                      ? "View approved listing"
                      : "Review listing"}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={change}
              >
                {pending
                  ? "Saving…"
                  : listing.blocked
                    ? "Restore as draft"
                    : "Withdraw listing"}
              </Button>
            </div>
          )}
        </div>
      )}
      {reviewing && (
        <PilotProductReview
          listing={reviewing}
          origin={apiOrigin}
          request={api}
          refresh={refresh}
          close={() => setReviewing(null)}
        />
      )}
    </div>
  );
}

function SampleCatalogue({ version }) {
  const [selected, setSelected] = useState(null);
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Unpublished sample products and their inventory.
      </p>
      <Region
        heading="Sample catalogue"
        path="/api/admin/sample-catalogue"
        version={version}
      >
        {(rows, _refresh, updateRows) => {
          const product = rows.find((row) => row.id === selected);
          return (
            <div className="grid gap-4">
              <RecordList
                rows={rows}
                columns={sampleCatalogueColumns}
                label="Sample catalogue"
                selected={selected}
                onSelect={setSelected}
              />
              {product && (
                <SampleNameForm
                  key={product.id}
                  record={product}
                  save={(body) =>
                    api(
                      "/api/admin/sample-catalogue/" + product.id + "/name",
                      body,
                    )
                  }
                  read={async () => {
                    const current = await api("/api/admin/sample-catalogue");
                    return current.find(({ id }) => id === product.id);
                  }}
                  reconcile={(current) =>
                    updateRows((previous) =>
                      previous.map((row) =>
                        row.id === current.id ? { ...row, ...current } : row,
                      ),
                    )
                  }
                />
              )}
              {product && (
                <SamplePriceForm
                  key={product.id}
                  product={product}
                  reconcile={(baseMinor) =>
                    updateRows((previous) =>
                      previous.map((row) =>
                        row.id === product.id
                          ? { ...row, base_minor: baseMinor }
                          : row,
                      ),
                    )
                  }
                />
              )}
              {product?.variants?.some((variant) => variant.stockVersion) && (
                <SampleStockEditor
                  key={product.id}
                  variants={product.variants}
                  save={(id, body) =>
                    api(
                      "/api/admin/sample-catalogue/" +
                        product.id +
                        "/variants/" +
                        id +
                        "/stock",
                      body,
                    )
                  }
                  read={async (id) => {
                    const current = await api("/api/admin/sample-catalogue");
                    return current
                      .find((row) => row.id === product.id)
                      ?.variants?.find((variant) => variant.id === id);
                  }}
                  reconcile={(current) =>
                    updateRows((previous) =>
                      previous.map((row) =>
                        row.id === product.id
                          ? {
                              ...row,
                              variants: row.variants.map((variant) =>
                                variant.id === current.id
                                  ? { ...variant, ...current }
                                  : variant,
                              ),
                            }
                          : row,
                      ),
                    )
                  }
                />
              )}
            </div>
          );
        }}
      </Region>
    </div>
  );
}

function SamplePriceForm({ product, reconcile }) {
  const [input, setInput] = useState((product.base_minor / 100).toFixed(2));
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState(false);
  const locked = useRef(false);
  const form = useRef(null);
  const notice = useRef(null);
  const errorId = useId();
  const coolingDown = useRetryAfter(failure?.retryAt);
  const requiresRead =
    failure?.outcomeUnknown || [401, 409].includes(failure?.status);
  const parts = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(input.trim());
  const minor = parts
    ? Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"))
    : 0;
  const valid = minor >= 1 && minor <= 1_000_000;
  const fieldError =
    failure?.fieldErrors?.baseMinor ??
    (!valid ? "Enter a price from $0.01 to $10,000.00." : undefined);
  const cannotSave =
    requiresRead ||
    coolingDown ||
    [403, 404].includes(failure?.status) ||
    !valid ||
    product.base_minor === minor;

  useEffect(() => {
    if (failure?.fieldErrors?.baseMinor)
      form.current?.elements.namedItem("sample-base-price")?.focus();
    else if (failure) notice.current?.focus();
  }, [failure]);

  async function submit(event) {
    event.preventDefault();
    if (locked.current || cannotSave) return;
    locked.current = true;
    setFailure(null);
    setBusy("Saving price…");
    try {
      const result = await api(
        `/api/admin/sample-catalogue/${product.id}/base-price`,
        { baseMinor: minor, expectedBaseMinor: product.base_minor },
      );
      if (result.id !== product.id || result.base_minor !== minor) {
        setFailure({
          outcomeUnknown: true,
          message:
            "ShopSure could not confirm the price. Check the current price.",
        });
        return;
      }
      reconcile(result.base_minor);
      setReview(false);
      form.current?.elements.namedItem("sample-base-price")?.focus();
      toast.success("Sample product base price saved.", {
        id: "sample-product-price-" + product.id,
      });
    } catch (error) {
      setFailure(error);
    } finally {
      locked.current = false;
      setBusy("");
    }
  }

  async function checkCurrent() {
    if (locked.current) return;
    locked.current = true;
    setBusy("Checking price…");
    try {
      const rows = await api("/api/admin/sample-catalogue");
      const current = rows.find(({ id }) => id === product.id);
      if (!current) {
        setFailure({
          status: 404,
          message: "This product is no longer available for editing.",
        });
        return;
      }
      reconcile(current.base_minor);
      setFailure(null);
      setReview(true);
      form.current?.elements.namedItem("sample-base-price")?.focus();
    } catch (error) {
      setFailure({ ...error, outcomeUnknown: true, message: error.message });
    } finally {
      locked.current = false;
      setBusy("");
    }
  }
  return (
    <form ref={form} className="grid gap-3" onSubmit={submit}>
      <p className="text-sm">
        Variant stock:{" "}
        {(product.variants ?? [])
          .map((v) => `${v.size ?? "One size"}: ${v.stock}`)
          .join(" · ") || "No variants"}
      </p>
      <label className="grid gap-2 text-sm">
        Base price (USD)
        <Input
          name="sample-base-price"
          inputMode="decimal"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            if (failure?.fieldErrors?.baseMinor) setFailure(null);
          }}
          readOnly={Boolean(busy)}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? errorId : undefined}
          required
        />
      </label>
      {fieldError && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {fieldError}
        </p>
      )}
      {failure && !failure.fieldErrors?.baseMinor && (
        <div className="grid gap-2">
          <p ref={notice} tabIndex={-1} role="alert" className="text-sm">
            {failure.message}
          </p>
          {failure.requestId && (
            <p className="text-xs text-muted-foreground">
              Request ID {failure.requestId}
            </p>
          )}
          {failure.status === 401 && (
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline"
            >
              Sign in in a new tab
            </a>
          )}
        </div>
      )}
      {review && (
        <p className="text-sm" role="status">
          {minor === product.base_minor
            ? "The current base price matches your draft."
            : `Current saved base price is ${money.format(product.base_minor / 100)}. Review it before saving your draft.`}
        </p>
      )}
      <span role="status" className="sr-only">
        {busy}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={Boolean(busy) || cannotSave}>
          {busy === "Saving price…" ? busy : "Save base price"}
        </Button>
        {requiresRead && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={Boolean(busy) || coolingDown}
            onClick={checkCurrent}
          >
            {busy === "Checking price…" ? busy : "Check current price"}
          </Button>
        )}
      </div>
    </form>
  );
}

const demoStageLabel = {
  queued: "Queued",
  packed: "Packed",
  ready_for_pickup: "Ready for pickup",
  collected: "Collected",
};

function DemoOperatorForm() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      await api("/api/admin/demo-pickup-operator", { password });
      setMessage({
        text: "The Avondale demo pickup operator is ready to sign in.",
      });
    } catch (error) {
      setMessage({ text: error.message, error: true });
    } finally {
      setPassword("");
      setPending(false);
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Demo pickup operator</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-3" onSubmit={submit}>
          <p className="text-sm text-muted-foreground">
            Create shopsure-demo-collection@example.invalid for the Avondale
            sample pickup centre.
          </p>
          <label className="grid gap-2 text-sm">
            New operator password
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              required
              minLength={12}
              maxLength={128}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {message && (
            <p role={message.error ? "alert" : "status"} className="text-sm">
              {message.text}
            </p>
          )}
          <div>
            <Button
              type="submit"
              size="sm"
              disabled={pending || password.length < 12}
            >
              Create pickup operator
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DemoOrderDirectory({ version, pickup }) {
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const [issuedCode, setIssuedCode] = useState("");
  async function collection(order, refresh) {
    setNotice("");
    setError("");
    setIssuedCode("");
    setPending(true);
    try {
      if (pickup) {
        await api(`/api/pickup/demo-orders/${order.id}/collect`, {
          code: code.trim().toUpperCase(),
        });
        setCode("");
        setNotice("Demo order updated: Collected.");
        refresh();
      } else {
        const result = await api(
          `/api/admin/demo-orders/${order.id}/collection-code`,
          {},
        );
        setIssuedCode(result.code);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }
  async function advance(order, refresh) {
    setError("");
    setNotice("");
    setPending(true);
    try {
      const result = await api(`/api/admin/demo-orders/${order.id}/stage`, {
        action: order.stage === "queued" ? "pack" : "ready",
      });
      setNotice(`Demo order updated: ${demoStageLabel[result.stage]}.`);
      refresh();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Sample fulfilment activity. No payment was collected.
      </p>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      <Region
        heading="Demo orders"
        path={pickup ? "/api/pickup/demo-orders" : "/api/admin/demo-orders"}
        version={version}
      >
        {(rows, refresh) => {
          const term = query.trim().toLowerCase();
          const visible = pickup
            ? rows
            : rows.filter(
                (row) =>
                  (stage === "all" || row.stage === stage) &&
                  [
                    demoOrderReference(row),
                    row.id,
                    row.product_name,
                    row.retailer,
                    row.pickup_site,
                  ].some((value) => value?.toLowerCase().includes(term)),
              );
          const order = visible.find((row) => row.id === selected);
          return (
            <div className="grid gap-4">
              {!pickup && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm">
                    Search visible demo orders
                    <Input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      disabled={pending}
                    />
                  </label>
                  <div className="grid gap-2 text-sm">
                    <span>Stage</span>
                    <Select
                      value={stage}
                      onValueChange={setStage}
                      disabled={pending}
                    >
                      <SelectTrigger size="sm" aria-label="Demo order stage">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All stages</SelectItem>
                        {Object.entries(demoStageLabel).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              <RecordList
                key={JSON.stringify([term, stage])}
                rows={visible}
                columns={demoOrderColumns}
                label="Demo orders"
                emptyAction={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      setStage("all");
                    }}
                  >
                    Clear filters
                  </Button>
                }
                selected={selected}
                onSelect={
                  pending
                    ? undefined
                    : (id) => {
                        setSelected(id);
                        setError("");
                        setNotice("");
                        setCode("");
                        setIssuedCode("");
                      }
                }
              />
              {order && (
                <div className="grid gap-2">
                  <p className="text-sm">
                    {order.size ?? "One size"} · Quantity {order.quantity} ·{" "}
                    {order.pickup_site}
                  </p>
                  {!pickup && ["queued", "packed"].includes(order.stage) && (
                    <div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() => void advance(order, refresh)}
                      >
                        {order.stage === "queued"
                          ? "Mark packed"
                          : "Mark ready for pickup"}
                      </Button>
                    </div>
                  )}
                  {order.stage === "ready_for_pickup" &&
                    (pickup ? (
                      <form
                        className="grid gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void collection(order, refresh);
                        }}
                      >
                        <label className="grid gap-2 text-sm">
                          Demo collection code
                          <Input
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            maxLength={43}
                            autoComplete="off"
                            required
                            disabled={pending}
                          />
                        </label>
                        <div>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={pending || !code.trim()}
                          >
                            Collect demo order
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="grid gap-2">
                        <div>
                          <Button
                            type="button"
                            size="sm"
                            disabled={pending}
                            onClick={() => void collection(order, refresh)}
                          >
                            Generate demo collection code
                          </Button>
                        </div>
                        {issuedCode && (
                          <label className="grid gap-2 text-sm">
                            Demo collection code (valid for five minutes)
                            <Input value={issuedCode} readOnly />
                          </label>
                        )}
                      </div>
                    ))}
                  {error && (
                    <div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={refresh}
                      >
                        Reload orders
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        }}
      </Region>
    </div>
  );
}

function demoOrderReference(row) {
  return `Demo ${row.id.slice(-8).toUpperCase()}`;
}

const demoOrderColumns = [
  {
    key: "id",
    title: "Demo reference",
    render: demoOrderReference,
  },
  { key: "product_name", title: "Product" },
  { key: "retailer", title: "Retailer" },
  {
    key: "stage",
    title: "Stage",
    render: (row) => (
      <Badge
        variant={
          ["ready_for_pickup", "collected"].includes(row.stage)
            ? "success-light"
            : "secondary"
        }
      >
        {demoStageLabel[row.stage]}
      </Badge>
    ),
  },
];

function PilotFulfilmentQueue({ role, version }) {
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("all");
  const [filters, setFilters] = useState(null);
  const [searchVersion, setSearchVersion] = useState(0);
  const [cursors, setCursors] = useState([null]);
  const after = cursors.at(-1);
  const query = new URLSearchParams({ paged: "1", ...filters });
  if (after) query.set("after", after);
  const path = filters
    ? `/api/pilot/fulfilment?${query}`
    : "/api/pilot/fulfilment";

  function clearFilters() {
    setReference("");
    setStatus("all");
    setFilters(null);
    setCursors([null]);
  }

  return (
    <Region
      key={`${path}:${searchVersion}`}
      heading="No-payment fulfilment"
      path={path}
      version={version}
      toolbar={
        <PilotFulfilmentFilters
          reference={reference}
          setReference={setReference}
          status={status}
          setStatus={setStatus}
          onSearch={(event) => {
            event.preventDefault();
            setFilters({
              ...(reference && { reference }),
              ...(status !== "all" && { status }),
            });
            setCursors([null]);
            setSearchVersion((value) => value + 1);
          }}
        />
      }
    >
      {({ orders, couriers, next_cursor, team }, refresh) => (
        <div className="grid gap-3">
          <PilotFulfilment
            orders={orders}
            couriers={couriers}
            role={role}
            save={api}
            refresh={refresh}
            team={team}
            clearFilters={
              filters && Object.keys(filters).length ? clearFilters : undefined
            }
          />
          {(after || next_cursor) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!after}
                onClick={() => setCursors((pages) => pages.slice(0, -1))}
              >
                Previous page
              </Button>
              <span role="status" className="text-sm">
                Page {cursors.length}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!next_cursor}
                onClick={() => setCursors((pages) => [...pages, next_cursor])}
              >
                Next page
              </Button>
            </div>
          )}
        </div>
      )}
    </Region>
  );
}

const retailerEvidenceQueues = [
  ["submitted", "Retailer applications"],
  ["approved", "Approved retailers"],
  ["changes_requested", "Changes requested"],
  ["rejected", "Denied applications"],
  ["suspended", "Suspended retailers"],
  ["closed", "Closed shops"],
];

function RetailerEvidenceWorkspace({ version, onReviewed }) {
  const [status, setStatus] = useState("submitted");
  const heading = retailerEvidenceQueues.find(([value]) => value === status)[1];
  return (
    <div className="grid gap-6">
      <div className="grid justify-items-start gap-2">
        <LabelForQueue status={status} onChange={setStatus} />
      </div>
      <RetailerApplicationQueue
        key={status}
        heading={heading}
        version={version}
        accessState={status === "submitted" ? undefined : status}
        onReviewed={onReviewed}
      />
      {!control && (
        <Region
          heading="Document retention"
          path="/api/admin/retailer-applications/retention"
          version={version}
        >
          {(policy, refresh) => (
            <RetailerRetentionEditor
              key={policy.revision}
              policy={policy}
              refresh={refresh}
            />
          )}
        </Region>
      )}
    </div>
  );
}

function LabelForQueue({ status, onChange }) {
  const id = useId();
  return (
    <>
      <span id={id} className="text-sm font-medium">
        Application status
      </span>
      <Select value={status} onValueChange={onChange}>
        <SelectTrigger size="sm" aria-labelledby={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {retailerEvidenceQueues.map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

function RetailerRetentionEditor({ policy, refresh }) {
  const id = useId();
  const inFlight = useRef(false);
  const [days, setDays] = useState(String(policy.days));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = /^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= 3650;
  async function save(event) {
    event.preventDefault();
    if (inFlight.current || !valid || error) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await api("/api/admin/retailer-applications/retention", {
        days: Number(days),
        revision: policy.revision,
      });
      toast.success("Document retention saved.");
      refresh();
    } catch {
      setError("Refresh the retention policy before retrying.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="grid justify-items-start gap-3"
      onSubmit={(event) => void save(event)}
    >
      <div className="grid gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          Days after denial or shop closure
        </label>
        <Input
          id={id}
          type="number"
          min={1}
          max={3650}
          step={1}
          value={days}
          disabled={busy || !!error}
          onChange={(event) => setDays(event.target.value)}
        />
      </div>
      {error && (
        <p role="status" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {error ? (
        <Button type="button" size="sm" variant="outline" onClick={refresh}>
          Refresh retention policy
        </Button>
      ) : (
        <Button
          type="submit"
          size="sm"
          disabled={busy || !valid || Number(days) === policy.days}
        >
          Save retention policy
        </Button>
      )}
    </form>
  );
}

function RetailerApplicationQueue({
  heading,
  accessState,
  version,
  onReviewed,
}) {
  const [cursors, setCursors] = useState([null]);
  const after = cursors.at(-1);
  const query = new URLSearchParams({ paged: "1" });
  if (accessState) query.set("status", accessState);
  if (after) query.set("after", after);
  const path = `/api/admin/retailer-applications?${query}`;

  return (
    <Region key={path} heading={heading} path={path} version={version}>
      {({ items, next_cursor }, refresh) => (
        <div className="grid gap-3">
          {items.length ? (
            <RetailerApplicationReview
              rows={items}
              apiOrigin={apiOrigin}
              decide={api}
              onReviewed={() => {
                setCursors([null]);
                onReviewed();
              }}
              refresh={refresh}
              accessState={accessState}
              label={heading}
            />
          ) : (
            <div className="staff-record-message">
              <Empty
                title={`No ${heading.toLowerCase()} to display`}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={refresh}
                  >
                    Refresh
                  </Button>
                }
              >
                New records will appear here as they are recorded.
              </Empty>
            </div>
          )}
          {(after || next_cursor) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!after}
                aria-label={`Previous page of ${heading.toLowerCase()}`}
                onClick={() => setCursors((pages) => pages.slice(0, -1))}
              >
                Previous page
              </Button>
              <span role="status" className="text-sm">
                Page {cursors.length}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!next_cursor}
                aria-label={`Next page of ${heading.toLowerCase()}`}
                onClick={() => setCursors((pages) => [...pages, next_cursor])}
              >
                Next page
              </Button>
            </div>
          )}
        </div>
      )}
    </Region>
  );
}

function RetailerCommissionEditor({ retailer, refresh }) {
  const inputId = useId();
  const inFlight = useRef(false);
  const current = retailer.commission_override_bps;
  const [rate, setRate] = useState(
    current === null ? "" : String(current / 100),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bps = rate === "" ? null : Math.round(Number(rate) * 100);
  const valid =
    bps === null || (/^\d{1,3}(\.\d{1,2})?$/.test(rate) && bps <= 10000);

  async function save(event) {
    event.preventDefault();
    if (inFlight.current || !valid || error) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await api(
        `/api/admin/retailers/${encodeURIComponent(retailer.id)}/commission`,
        {
          commission_override_bps: bps,
          revision: retailer.commission_revision,
        },
      );
      toast.success("Retailer commission saved.");
      refresh();
    } catch {
      setError("Refresh the retailer record before retrying.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Commission</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid justify-items-start gap-3"
          onSubmit={(event) => void save(event)}
        >
          <p className="text-sm">
            Current rate for {retailer.display_name} is{" "}
            {(current ?? 1500) / 100}%.
          </p>
          <div className="grid gap-2">
            <label htmlFor={inputId} className="text-sm font-medium">
              Override percentage
            </label>
            <Input
              id={inputId}
              type="number"
              min={0}
              max={100}
              step="0.01"
              placeholder="15"
              aria-describedby={inputId + "-help"}
              value={rate}
              disabled={busy || !!error}
              onChange={(event) => setRate(event.target.value)}
            />
            <p id={inputId + "-help"} className="text-xs text-muted-foreground">
              Leave blank to use the 15% default for new orders.
            </p>
          </div>
          {error && (
            <p role="status" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {error ? (
            <Button type="button" size="sm" variant="outline" onClick={refresh}>
              Refresh retailer
            </Button>
          ) : (
            <Button
              type="submit"
              size="sm"
              disabled={busy || !valid || bps === current}
            >
              Save commission
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

function RetailerStoreHandoff({ retailer, version }) {
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  return (
    <Region
      heading="ShopSure collection"
      path={`/api/admin/retailers/${encodeURIComponent(retailer.id)}/store`}
      version={version}
    >
      {({ store }, refresh) =>
        store ? (
          <div className="grid gap-3">
            <p className="text-sm">
              {store.pickup_notes || "No pickup instructions yet."}
            </p>
            <dl className="grid gap-2">
              {days.map((day, index) => (
                <div key={day} className="flex justify-between gap-2 text-sm">
                  <dt>{day}</dt>
                  <dd className="tabular-nums">
                    {store.hours[index]
                      ? `${store.hours[index].opens} to ${store.hours[index].closes}`
                      : "Closed"}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">Harare time</p>
          </div>
        ) : (
          <Empty
            title="No store hours set"
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={refresh}
              >
                Refresh store hours
              </Button>
            }
          />
        )
      }
    </Region>
  );
}

const commissionOrdersColumns = [
  { key: "id", title: "Order" },
  {
    key: "placed_at",
    title: "Placed",
    render: ({ placed_at }) => auditDate.format(new Date(placed_at)),
  },
  {
    key: "merchandise_minor",
    title: "Merchandise",
    render: ({ merchandise_minor }) =>
      merchandise_minor === null
        ? "Unavailable"
        : money.format(Number(merchandise_minor) / 100),
  },
  {
    key: "commission_bps",
    title: "Rate",
    render: ({ commission_bps }) => `${commission_bps / 100}%`,
  },
  {
    key: "commission_minor",
    title: "Commission",
    render: ({ commission_minor }) =>
      money.format(Number(commission_minor) / 100),
  },
];

function RetailerCommissionOrders({ retailer, version }) {
  const [pages, setPages] = useState([null]);
  const cursor = pages.at(-1);
  const query = cursor ? "?" + new URLSearchParams(cursor) : "";
  const path = `/api/admin/retailers/${encodeURIComponent(retailer.id)}/commission/orders${query}`;
  return (
    <Region heading="Recorded commission" path={path} version={version}>
      {({ items, next_cursor }, refresh) => (
        <div className="grid gap-4">
          {items.length ? (
            <RecordList
              rows={items}
              columns={commissionOrdersColumns}
              paginate={false}
              label="Paid order commission"
            />
          ) : (
            <Empty
              title="No recorded commission"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={refresh}
                >
                  Refresh commission
                </Button>
              }
            >
              Paid orders with a recorded commission appear here.
            </Empty>
          )}
          {(cursor || next_cursor) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!cursor}
                onClick={() => setPages((current) => current.slice(0, -1))}
              >
                Previous page
              </Button>
              <span role="status" className="text-sm">
                Page {pages.length}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!next_cursor}
                onClick={() => setPages((current) => [...current, next_cursor])}
              >
                Next page
              </Button>
            </div>
          )}
        </div>
      )}
    </Region>
  );
}

function RetailerDirectory({ version }) {
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const labelId = useId();
  const retailerPath = "/api/admin/retailers";
  return (
    <Region
      heading="Retailers"
      path={
        submittedSearch
          ? `${retailerPath}?q=${encodeURIComponent(submittedSearch)}`
          : retailerPath
      }
      version={version}
      toolbar={
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSelected(null);
            setSubmittedSearch(search.trim());
          }}
        >
          <label htmlFor={labelId} className="sr-only">
            Search retailer names
          </label>
          <Input
            id={labelId}
            value={search}
            maxLength={100}
            placeholder="Retailer name"
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button type="submit" size="sm" variant="outline">
            Search
          </Button>
          {submittedSearch && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch("");
                setSubmittedSearch("");
                setSelected(null);
              }}
            >
              Clear search
            </Button>
          )}
        </form>
      }
    >
      {(rows, refresh, updateRows) => {
        const retailer = rows.find((row) => row.id === selected);
        return (
          <div className="grid gap-4">
            <RecordList
              rows={rows}
              columns={retailerColumns}
              label="Retailers"
              selected={selected}
              onSelect={setSelected}
              emptyAction={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={refresh}
                >
                  Refresh retailers
                </Button>
              }
            />
            {!control && retailer?.store_settings && (
              <RetailerStoreHandoff
                key={retailer.id}
                retailer={retailer}
                version={version}
              />
            )}
            {!control && retailer?.commission_revision && (
              <>
                <RetailerCommissionEditor
                  key={`${retailer.id}:${retailer.commission_revision}`}
                  retailer={retailer}
                  refresh={refresh}
                />
                <RetailerCommissionOrders
                  key={retailer.id}
                  retailer={retailer}
                  version={version}
                />
              </>
            )}
            {retailer?.name_editable && (
              <SampleNameForm
                key={retailer.id}
                subject="retailer"
                record={{ id: retailer.id, name: retailer.display_name }}
                save={async (body) => {
                  const saved = await api(
                    retailerPath + "/" + retailer.id + "/name",
                    body,
                  );
                  return { id: saved.id, name: saved.display_name };
                }}
                read={async () => {
                  const current = (await api(retailerPath)).find(
                    ({ id }) => id === retailer.id,
                  );
                  return current?.name_editable
                    ? { id: current.id, name: current.display_name }
                    : null;
                }}
                reconcile={(current) =>
                  updateRows((previous) =>
                    previous.map((row) =>
                      row.id === current.id
                        ? { ...row, display_name: current.name }
                        : row,
                    ),
                  )
                }
                onCancel={() => setSelected(null)}
              />
            )}
            {retailer && !retailer.name_editable && (
              <p className="text-sm text-muted-foreground">
                Only sample retailer names can be edited here.
              </p>
            )}
          </div>
        );
      }}
    </Region>
  );
}

const operatorDirectories = {
  centres: {
    path: "/api/admin/pickup-sites",
    columns: [{ key: "name", title: "Pickup centre" }],
  },
};
const controlDirectories = {
  roles: {
    path: "/api/admin/access-summary",
    columns: [
      {
        key: "id",
        title: "Role",
        render: (row) => staffRoleLabels[row.id] ?? row.id.replaceAll("_", " "),
      },
      { key: "assignments", title: "Assignments" },
    ],
  },
};
const auditColumns = [
  {
    key: "action",
    title: "Event",
    render: (event) => event.action.replaceAll("_", " "),
  },
  {
    key: "occurred_at",
    title: "Recorded",
    render: (event) => (
      <time dateTime={event.occurred_at}>
        {auditDate.format(new Date(event.occurred_at))}
      </time>
    ),
  },
  {
    key: "subject_id",
    title: "Reference",
    width: 108,
    render: (event) => (
      <span className="whitespace-nowrap tabular-nums">
        {event.subject_id?.slice(0, 8) ?? "—"}
      </span>
    ),
  },
];

const fullAuditColumns = [
  { ...auditColumns[0], title: "Action" },
  auditColumns[1],
  {
    key: "subject_id",
    title: "Subject reference",
    render: (event) => <span className="break-all">{event.subject_id}</span>,
  },
  {
    key: "actor_id",
    title: "Actor reference",
    render: (event) => (
      <span className="break-all">{event.actor_id ?? "—"}</span>
    ),
  },
];

function AuditDirectory({ version }) {
  const pageSize = 6;
  const [filters, setFilters] = useState({});
  const [cursors, setCursors] = useState([""]);
  const query = new URLSearchParams({
    limit: String(pageSize + 1),
    ...filters,
  });
  const cursor = cursors.at(-1);
  if (cursor) query.set("before", cursor);
  const path = "/api/admin/audit?" + query;

  function apply(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setFilters(
      Object.fromEntries(
        [...fields]
          .map(([name, value]) => [
            name,
            name === "since" && value ? value + "T00:00:00Z" : value.trim(),
          ])
          .filter(([, value]) => value),
      ),
    );
    setCursors([""]);
  }

  return (
    <div className="grid gap-4">
      <form
        className="grid gap-3"
        onSubmit={apply}
        onReset={() => {
          setFilters({});
          setCursors([""]);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-2 text-sm">
            Exact audit action
            <Input
              name="action"
              placeholder="demo_order_packed"
              maxLength={80}
              pattern="[a-z][a-z0-9_]{0,79}"
              title="Start with a lowercase letter. Use lowercase letters, numbers or underscores."
            />
          </label>
          <label className="grid gap-2 text-sm">
            Exact subject reference
            <Input name="subject" maxLength={128} />
          </label>
          <label className="grid gap-2 text-sm">
            Exact actor reference
            <Input name="actor" maxLength={128} />
          </label>
          <label className="grid gap-2 text-sm">
            From date (UTC)
            <Input name="since" type="date" max="9999-12-31" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm">
            Apply filters
          </Button>
          <Button type="reset" size="sm" variant="outline">
            Reset filters
          </Button>
        </div>
      </form>
      <Region key={path} heading="Audit events" path={path} version={version}>
        {(events) => {
          const rows = events.slice(0, pageSize);
          const next = events.length > pageSize ? rows.at(-1).id : null;
          return (
            <div className="grid gap-3">
              <RecordList
                rows={rows}
                columns={fullAuditColumns}
                label="Audit events"
                paginate={false}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!cursor}
                  onClick={() =>
                    setCursors((previous) => previous.slice(0, -1))
                  }
                >
                  Previous page
                </Button>
                <span className="text-sm" role="status">
                  Page {cursors.length}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!next}
                  onClick={() => setCursors((previous) => [...previous, next])}
                >
                  Next page
                </Button>
              </div>
            </div>
          );
        }}
      </Region>
    </div>
  );
}

function OverviewCounts({ version, isolatedFixtures }) {
  return (
    <Region
      heading="Marketplace activity"
      path="/api/admin/overview"
      version={version}
    >
      {(counts) => (
        <div className="grid gap-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Retailers", counts.retailers],
              ["Pickup centres", counts.pickupCentres],
              ["Products", counts.products],
              ["Published products", counts.publishedProducts],
              ["Variants", counts.variants],
              ["Out-of-stock variants", counts.outOfStockVariants],
              ["Real orders", counts.realOrders],
              ["Audit events", counts.auditEvents],
            ].map(([label, count]) => (
              <div className="grid gap-1" key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
          {isolatedFixtures && (
            <div className="grid gap-2">
              <h3 className="text-sm font-semibold">Demo orders</h3>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Total", counts.demoOrders.total],
                  ["Queued", counts.demoOrders.queued],
                  ["Packed", counts.demoOrders.packed],
                  ["Ready for pickup", counts.demoOrders.readyForPickup],
                  ["Collected", counts.demoOrders.collected],
                ].map(([label, count]) => (
                  <div className="grid gap-1" key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="text-sm font-semibold tabular-nums">
                      {count}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Refreshed{" "}
            <time dateTime={counts.refreshedAt}>
              {auditDate.format(new Date(counts.refreshedAt))}
            </time>
          </p>
        </div>
      )}
    </Region>
  );
}

function orderMetrics(orders, separateQueue = false) {
  return (
    <Metrics
      items={[
        [
          separateQueue ? "Payment checkout orders" : "Visible orders",
          orders.length,
          ClipboardList,
        ],
        [
          "Paid",
          orders.filter((order) => order.status === "paid").length,
          CircleCheck,
        ],
        [
          "In fulfillment",
          orders.filter((order) => fulfillmentStatuses.has(order.status))
            .length,
          Truck,
        ],
        [
          "Released",
          orders.filter((order) => order.status === "released").length,
          PackageCheck,
        ],
      ]}
    />
  );
}

function OverviewLinks({ title, icon, links, navigate }) {
  return (
    <Panel title={title} icon={icon}>
      <div className="staff-overview-links">
        {links.map(([label, path]) => (
          <a
            key={path}
            href={path}
            onClick={(event) => navigate(event, path.slice(1))}
          >
            {label}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ))}
      </div>
    </Panel>
  );
}

function WorkspaceToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme}
      closeButton
      visibleToasts={1}
      toastOptions={{ closeButtonAriaLabel: "Dismiss notification" }}
      style={{
        "--normal-bg": "hsl(var(--popover))",
        "--normal-text": "hsl(var(--popover-foreground))",
        "--normal-border": "hsl(var(--border))",
      }}
    />
  );
}

createRoot(document.getElementById("root")).render(
  <ThemeProvider>
    <Workspace />
    <WorkspaceToaster />
  </ThemeProvider>,
);
