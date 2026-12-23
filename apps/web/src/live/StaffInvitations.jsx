import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRetryAfter } from "./useRetryAfter";

const operatorOrigin =
  import.meta.env.VITE_STAFF_OPERATOR_ORIGIN ||
  "https://shopsure-operator.pages.dev";
const invitationPage = new URL("/staff-invitation", operatorOrigin).href;

export function StaffInvitationIssue({
  request,
  centres,
  fulfilmentOnly = false,
}) {
  const [role, setRole] = useState("");
  const [site, setSite] = useState("");
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const locked = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (locked.current || !role || (role === "pickup_operator" && !site))
      return;
    const email = new FormData(event.currentTarget).get("email").trim();
    locked.current = true;
    setPending(true);
    setProblem("");
    setResult(null);
    try {
      const issued = await request("/api/admin/staff-invitations", {
        email,
        role,
        ...(role === "pickup_operator" && { pickup_site_id: site }),
      });
      if (
        (issued?.email_accepted !== true &&
          !/^[A-Za-z0-9_-]{43}$/.test(issued?.code)) ||
        !Number.isFinite(Date.parse(issued.expires_at))
      )
        throw new Error();
      setResult(issued);
    } catch (error) {
      setProblem(
        {
          invitation_email_unconfirmed:
            "ShopSure could not confirm the invitation email. Check the address and try again.",
          invitation_limited:
            "Wait a minute before sending another invitation.",
          invitation_account_exists:
            "An account already uses that email address.",
          invitation_control_reserved:
            "Control has already reserved the invitation for this email address.",
          staff_scope_not_found: "Choose a pickup centre that is open.",
          invalid_input: "Check the email address and selected role.",
        }[error.code] ??
          "ShopSure could not confirm this invitation. Create another for the same email to replace any code from this attempt.",
      );
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return (
    <section
      className="grid gap-3 border-t pt-4"
      aria-labelledby="staff-invitation-heading"
    >
      <h3 id="staff-invitation-heading" className="text-sm font-semibold">
        {fulfilmentOnly ? "Invite fulfilment staff" : "Create staff invitation"}
      </h3>
      <form onSubmit={submit} className="grid gap-3">
        <label className="grid gap-1 text-sm">
          Staff email
          <Input
            type="email"
            name="email"
            autoComplete="off"
            maxLength={254}
            required
            disabled={pending}
            onChange={() => setResult(null)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Select
            value={role}
            onValueChange={(value) => {
              setRole(value);
              setResult(null);
            }}
            disabled={pending}
          >
            <SelectTrigger aria-label="Invitation role" size="sm">
              <SelectValue placeholder="Choose a role" />
            </SelectTrigger>
            <SelectContent>
              {!fulfilmentOnly && (
                <SelectItem value="admin">Administrator</SelectItem>
              )}
              <SelectItem value="deliverer">Deliverer</SelectItem>
              <SelectItem value="pickup_operator">
                Collection Centre operator
              </SelectItem>
            </SelectContent>
          </Select>
          {role === "pickup_operator" && (
            <Select
              value={site}
              onValueChange={(value) => {
                setSite(value);
                setResult(null);
              }}
              disabled={pending || !centres.length}
            >
              <SelectTrigger
                aria-label="Pickup centre for invitation"
                size="sm"
              >
                <SelectValue placeholder="Choose a pickup centre" />
              </SelectTrigger>
              <SelectContent>
                {centres.map(({ id, name }) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {role === "pickup_operator" && !centres.length && (
          <p className="text-sm text-muted-foreground">
            Open a pickup centre before inviting an operator.
          </p>
        )}
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <div>
          <Button
            type="submit"
            size="sm"
            disabled={pending || !role || (role === "pickup_operator" && !site)}
          >
            {pending ? "Creating invitation…" : "Create invitation"}
          </Button>
        </div>
      </form>
      {result?.email_accepted && (
        <p role="status" className="text-sm">
          Email accepted for delivery. Ask the recipient to open ShopSure and
          select Accept staff invitation at sign-in. The code expires in 24
          hours.
        </p>
      )}
      {result && !result.email_accepted && (
        <div className="grid gap-2">
          <p role="status" className="text-sm">
            Invitation created. Share the code privately with the intended staff
            member.
          </p>
          <label className="grid gap-1 text-sm">
            Invitation code
            <Input
              readOnly
              value={result.code}
              spellCheck={false}
              onFocus={(event) => event.target.select()}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Expires{" "}
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(result.expires_at))}
          </p>
          <a
            className="text-sm underline underline-offset-4"
            href={invitationPage}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the invitation page
          </a>
        </div>
      )}
    </section>
  );
}

export function StaffInvitationRedeem({ request }) {
  const [attempt, setAttempt] = useState(0);
  const [capability, setCapability] = useState("loading");
  const [failure, setFailure] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const locked = useRef(false);
  const coolingDown = useRetryAfter(failure?.retryAt);

  useEffect(() => {
    let current = true;
    request("/api/staff/invitations").then(
      (result) => {
        if (current)
          setCapability(result?.enabled === true ? "enabled" : "unavailable");
      },
      (error) => {
        if (current)
          setCapability(error.status === 404 ? "unavailable" : "error");
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, request]);

  async function submit(event) {
    event.preventDefault();
    if (locked.current || coolingDown) return;
    const values = new FormData(event.currentTarget);
    locked.current = true;
    setPending(true);
    setFailure(null);
    try {
      const confirmation = await request("/api/staff/invitations/redeem", {
        email: values.get("email").trim(),
        code: values.get("code").trim(),
        name: values.get("name").trim(),
        password: values.get("password"),
      });
      if (confirmation?.ok !== true) throw new Error();
      setAccepted(true);
    } catch (error) {
      setFailure(error);
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return (
    <main className="mx-auto grid max-w-md gap-3 p-6">
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={1}>
            Accept a staff invitation
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {capability === "loading" && (
            <div role="status">
              <span className="sr-only">Loading invitation form</span>
              <Skeleton className="h-24 w-full" />
            </div>
          )}
          {capability === "unavailable" && (
            <p className="text-sm">
              Staff invitations are unavailable in this workspace.
            </p>
          )}
          {capability === "error" && (
            <div className="grid gap-2">
              <p role="alert" className="text-sm">
                ShopSure could not check invitation availability.
              </p>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setCapability("loading");
                    setAttempt((value) => value + 1);
                  }}
                >
                  Retry
                </Button>
              </div>
            </div>
          )}
          {accepted && (
            <p role="status" className="text-sm">
              Invitation accepted. Deliverers and Collection Centre staff can
              sign in to the ShopSure app. Collection Centre staff can also use
              Operations.
            </p>
          )}
          {capability === "enabled" && !accepted && (
            <form onSubmit={submit} className="grid gap-3">
              <label className="grid gap-1 text-sm">
                Staff email
                <Input
                  type="email"
                  name="email"
                  autoComplete="username"
                  maxLength={254}
                  required
                  disabled={pending}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Invitation code
                <Input
                  name="code"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  pattern="[A-Za-z0-9_\x2d]{43}"
                  required
                  disabled={pending}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Full name
                <Input
                  name="name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  disabled={pending}
                />
              </label>
              <label className="grid gap-1 text-sm">
                New password
                <Input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                  disabled={pending}
                />
              </label>
              {failure && (
                <p className="text-sm text-destructive" role="alert">
                  {{
                    invitation_unavailable:
                      "This code is unavailable. If you recently accepted the invitation, try signing in. Otherwise ask the sender for a new code.",
                    invalid_input:
                      "Check your invitation details and choose a password with at least 12 characters.",
                    invitation_limited:
                      "Too many attempts. Wait before trying again.",
                  }[failure.code] ??
                    "ShopSure could not confirm acceptance. Try signing in before retrying the invitation."}
                </p>
              )}
              <div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={pending || coolingDown}
                >
                  {pending ? "Accepting invitation…" : "Accept invitation"}
                </Button>
              </div>
            </form>
          )}
          <a className="text-sm underline underline-offset-4" href="/">
            Back to Operations sign-in
          </a>
        </CardContent>
      </Card>
    </main>
  );
}
