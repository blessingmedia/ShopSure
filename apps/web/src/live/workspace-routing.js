const origins = {
  control:
    import.meta.env.VITE_STAFF_CONTROL_ORIGIN ||
    "https://shopsure-control.pages.dev",
  operator:
    import.meta.env.VITE_STAFF_OPERATOR_ORIGIN ||
    "https://shopsure-operator.pages.dev",
};

export const workspaceKey =
  import.meta.env.VITE_SHOPSURE_WORKSPACE === "control"
    ? "control"
    : "operator";

const otherWorkspace = workspaceKey === "control" ? "operator" : "control";
const handoffStateKey = "shopsure-workspace-state";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export function workspaceFor(role) {
  if (role === "admin" || role === "superadmin") return "control";
  if (role === "retailer" || role === "pickup_operator") return "operator";
  return null;
}

function navigate(workspace, params) {
  const url = new URL("/", origins[workspace]);
  url.hash = new URLSearchParams(params).toString();
  window.location.replace(url);
}

export function startWorkspaceHandoff(workspace) {
  navigate(workspace, { handoff: "start" });
}

export async function resumeWorkspaceHandoff(api) {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const stage = params.get("handoff");
  if (!stage) return false;
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );

  // A destination-generated nonce binds this login to the current browser tab.
  if (stage === "start") {
    const state = crypto.randomUUID();
    sessionStorage.setItem(handoffStateKey, state);
    navigate(otherWorkspace, { handoff: "issue", state });
    return true;
  }

  const state = params.get("state");
  if (!uuid.test(state ?? ""))
    throw new Error("Sign-in transfer expired. Please retry.");
  if (stage === "issue") {
    const { code } = await api("/api/auth/staff/handoff", { state });
    navigate(otherWorkspace, { handoff: "redeem", state, code });
    return true;
  }

  const expected = sessionStorage.getItem(handoffStateKey);
  sessionStorage.removeItem(handoffStateKey);
  if (stage !== "redeem" || state !== expected || !params.get("code"))
    throw new Error("Sign-in transfer expired. Please retry.");
  await api("/api/auth/staff/handoff/redeem", {
    state,
    code: params.get("code"),
  });
  return false;
}
