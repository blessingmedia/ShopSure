import React, { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Empty, RecordList } from "../control/ControlUI";
import { staffRoleLabels } from "./WorkspaceShell";
import { useRetryAfter } from "./useRetryAfter";

const columns = [
  { key: "name", title: "Staff member" },
  { key: "role", title: "Role", render: ({ role }) => staffRoleLabels[role] },
  {
    key: "scopeName",
    title: "Scope",
    render: ({ scopeName }) => scopeName ?? "Unassigned",
  },
];

export function StaffAssignments({
  data,
  refresh,
  save,
  read,
  update,
  governance,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const selected = data.assignments.find(({ id }) => id === selectedId);
  if (data.assignments.length === 0) {
    return (
      <Empty
        title={
          governance ? "No staff assignments" : "No scoped staff assignments"
        }
        action={
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            Refresh assignments
          </Button>
        }
      />
    );
  }
  return (
    <div className="grid gap-4">
      <RecordList
        rows={data.assignments}
        columns={columns}
        label={governance ? "Staff assignments" : "Scoped staff assignments"}
        selected={selectedId}
        onSelect={setSelectedId}
      />
      {selected && (
        <AssignmentForm
          key={selected.id}
          assignment={selected}
          data={data}
          save={save}
          read={read}
          update={update}
        />
      )}
    </div>
  );
}

function AssignmentForm({ assignment, data, save, read, update }) {
  const [role, setRole] = useState(assignment.role);
  const [scopeId, setScopeId] = useState(assignment.scopeId ?? "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState(null);
  const [reviewed, setReviewed] = useState(false);
  const scoped = ["retailer", "pickup_operator"].includes(assignment.role);
  const lock = useRef(false);
  const coolingDown = useRetryAfter(failure?.retryAt);
  const requiresRead =
    failure?.outcomeUnknown || [401, 409].includes(failure?.status);
  const blocked =
    requiresRead || coolingDown || [403, 404].includes(failure?.status);
  const scopes = role === "retailer" ? data.retailers : data.centres;
  const scope = scopes.find(({ id }) => id === scopeId);
  const changed =
    scoped &&
    scope &&
    (role !== assignment.role || scopeId !== assignment.scopeId);

  async function submit(revoke = false) {
    if (lock.current || blocked || (!revoke && !changed)) return;
    lock.current = true;
    setBusy(revoke ? "Revoking access…" : "Saving assignment…");
    setFailure(null);
    try {
      const result = await save(assignment.id, {
        expectedVersion: assignment.version,
        ...(revoke ? { role: "revoke" } : { role, scopeId }),
      });
      if (
        result.id !== assignment.id ||
        (revoke
          ? result.revoked !== true
          : result.role !== role ||
            result.scopeId !== scopeId ||
            !result.version)
      ) {
        setFailure({
          outcomeUnknown: true,
          message:
            "ShopSure could not confirm this change. Check the current assignment.",
        });
        return;
      }
      setConfirming(false);
      setReviewed(false);
      update(
        revoke ? result : { ...assignment, ...result, scopeName: scope.name },
      );
      toast.success(
        revoke ? "Staff access revoked." : "Staff assignment saved.",
        { id: "assignment-" + assignment.id },
      );
    } catch (error) {
      setFailure(error);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  async function checkCurrent() {
    if (lock.current) return;
    lock.current = true;
    setBusy("Checking assignment…");
    try {
      const current = (await read()).assignments.find(
        ({ id }) => id === assignment.id,
      );
      setFailure(null);
      if (current) {
        update(current);
        setReviewed(true);
      } else {
        setConfirming(false);
        update({ id: assignment.id, revoked: true });
        toast.info(
          "This assignment is no longer in the scoped staff directory.",
          {
            id: "assignment-" + assignment.id,
          },
        );
      }
    } catch (error) {
      setFailure({
        outcomeUnknown: true,
        status: error.status,
        retryAt: error.retryAt,
        message:
          error.status === 401
            ? error.message
            : "ShopSure could not check the current assignment. Try the check again.",
      });
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  const recovery = failure && (
    <div className="grid gap-2">
      <p role="alert" className="text-sm">
        {{
          staff_scope_not_found:
            "That scope is no longer available. Choose another scope.",
          staff_centre_in_use:
            "This centre has active pickup work. Assign another operator before removing this assignment.",
          staff_courier_in_use:
            "This courier has active deliveries. Resolve those orders before revoking access.",
        }[failure.code] ?? failure.message}
      </p>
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
      {requiresRead && (
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={checkCurrent}
            disabled={Boolean(busy) || coolingDown}
          >
            Check current assignment
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="text-sm">
        {assignment.name} · {staffRoleLabels[assignment.role]} ·{" "}
        {assignment.scopeName ?? "Unassigned"}
      </p>
      {scoped && (
        <p className="text-xs text-muted-foreground">
          {reviewed
            ? "Review the current assignment above before saving."
            : "Saving a new assignment signs this staff member out."}
        </p>
      )}
      {scoped && (
        <div className="flex flex-wrap gap-2">
          <Select
            value={role}
            onValueChange={(value) => {
              setRole(value);
              setScopeId("");
            }}
            disabled={Boolean(busy)}
          >
            <SelectTrigger size="sm" aria-label="Staff role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="retailer">Retailer</SelectItem>
              <SelectItem value="pickup_operator">Pickup operator</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={scopeId}
            onValueChange={setScopeId}
            disabled={Boolean(busy) || scopes.length === 0}
          >
            <SelectTrigger size="sm" aria-label="Staff scope">
              <SelectValue
                placeholder={
                  role === "retailer"
                    ? "Select a retailer"
                    : "Select a pickup centre"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {scopes.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!confirming && recovery}
      <span role="status" className="sr-only">
        {busy}
      </span>
      <div className="flex flex-wrap gap-2">
        {scoped && (
          <Button
            type="submit"
            size="sm"
            disabled={Boolean(busy) || blocked || !changed}
          >
            {busy === "Saving assignment…" ? busy : "Save assignment"}
          </Button>
        )}
        <AlertDialog
          open={confirming}
          onOpenChange={(open) => {
            if (!lock.current) setConfirming(open);
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(busy) || blocked}
            >
              Revoke staff access
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogTitle>Revoke staff access?</AlertDialogTitle>
              <AlertDialogDescription>
                {assignment.name} will be signed out and lose access to staff
                workspaces.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {recovery}
            <AlertDialogFooter>
              <AlertDialogCancel
                type="button"
                size="sm"
                disabled={Boolean(busy)}
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                type="button"
                variant="destructive"
                size="sm"
                disabled={Boolean(busy) || blocked}
                onClick={(event) => {
                  event.preventDefault();
                  void submit(true);
                }}
              >
                {busy === "Revoking access…" ? busy : "Revoke access"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </form>
  );
}
