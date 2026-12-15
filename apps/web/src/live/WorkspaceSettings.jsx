import React, { useEffect, useState } from "react";
import {
  LaptopMinimal,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Panel } from "../control/ControlUI";
import { useTheme } from "../theme/ThemeProvider";
import { ExchangeRateSettings } from "./ExchangeRateSettings";

const accountPath = "/api/staff/account";
const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function Profile({ profile, roleLabel, api }) {
  const [savedName, setSavedName] = useState(profile.name);
  const [name, setName] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function save(event) {
    event.preventDefault();
    const next = name.trim();
    if (saving || !next || next === savedName) return;
    setSaving(true);
    setFeedback(null);
    try {
      const result = await api(accountPath, { name: next });
      setName(result.name);
      setSavedName(result.name);
      setFeedback({ message: "Display name updated." });
    } catch (error) {
      setFeedback({ message: error.message, error: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Profile" icon={UserRound}>
      <form className="grid gap-4" onSubmit={save}>
        <div className="grid gap-2">
          <label htmlFor="staff-display-name" className="text-sm font-medium">
            Display name
          </label>
          <Input
            id="staff-display-name"
            autoComplete="name"
            value={name}
            maxLength={80}
            required
            readOnly={saving}
            onChange={(event) => {
              setName(event.target.value);
              setFeedback(null);
            }}
          />
        </div>
        <dl className="staff-settings-facts">
          <div>
            <dt>Sign-in email</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>Workspace role</dt>
            <dd>{roleLabel}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            size="sm"
            disabled={saving || !name.trim() || name.trim() === savedName}
          >
            {saving ? "Saving…" : "Save display name"}
          </Button>
          {feedback && (
            <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>
          )}
        </div>
      </form>
    </Panel>
  );
}

function Session({ session, api, onSignOut, signingOut }) {
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function signOutOthers() {
    if (revoking) return;
    setRevoking(true);
    setFeedback(null);
    try {
      await api(`${accountPath}/sign-out-others`, {});
      setConfirming(false);
      setFeedback({ message: "Other sessions signed out." });
    } catch (error) {
      setFeedback({ message: error.message, error: true });
    } finally {
      setRevoking(false);
    }
  }

  return (
    <Panel title="Session" icon={ShieldCheck}>
      <div className="grid gap-4">
        <dl className="staff-settings-facts">
          <div>
            <dt>Signed in</dt>
            <dd>
              <time dateTime={session.startedAt}>
                {timestamp.format(new Date(session.startedAt))}
              </time>
            </dd>
          </div>
          <div>
            <dt>Current expiry</dt>
            <dd>
              <time dateTime={session.expiresAt}>
                {timestamp.format(new Date(session.expiresAt))}
              </time>
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <AlertDialog
            open={confirming}
            onOpenChange={(open) => {
              if (revoking) return;
              setConfirming(open);
              if (open) setFeedback(null);
            }}
          >
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={signingOut}
              >
                <LaptopMinimal aria-hidden="true" /> Sign out other sessions
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Sign out other sessions?</AlertDialogTitle>
                <AlertDialogDescription>
                  This session will stay signed in.
                </AlertDialogDescription>
              </AlertDialogHeader>
              {feedback?.error && <p role="alert">{feedback.message}</p>}
              <AlertDialogFooter>
                <AlertDialogCancel type="button" disabled={revoking}>
                  Cancel
                </AlertDialogCancel>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={signOutOthers}
                  disabled={revoking}
                >
                  {revoking ? "Signing out…" : "Sign out other sessions"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onSignOut}
            disabled={signingOut || revoking}
          >
            <LogOut aria-hidden="true" /> Sign out here
          </Button>
        </div>
        {!confirming && feedback && (
          <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>
        )}
      </div>
    </Panel>
  );
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  const choices = [
    ["light", "Light", Sun],
    ["dark", "Dark", Moon],
    ["system", "System", Monitor],
  ];
  return (
    <Panel
      title="Appearance"
      icon={Monitor}
      description="Theme for this browser."
      className="staff-settings-appearance"
    >
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Colour theme"
      >
        {choices.map(([value, label, Icon]) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={theme === value ? "default" : "outline"}
            aria-pressed={theme === value}
            onClick={() => setTheme(value)}
          >
            <Icon aria-hidden="true" /> {label}
          </Button>
        ))}
      </div>
    </Panel>
  );
}

export function WorkspaceSettings({
  api,
  exchangeRates,
  version,
  roleLabel,
  onSignOut,
  signingOut,
}) {
  const [request, setRequest] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setRequest({ loading: true });
    api(accountPath).then(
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
  }, [api, retry, version]);

  return (
    <div className="staff-settings">
      {request.loading && (
        <Panel title="Account details">
          <div role="status" className="grid gap-3">
            <span className="sr-only">Loading account details</span>
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        </Panel>
      )}
      {request.error && (
        <Panel title="Account details">
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert">{request.error}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry
            </Button>
          </div>
        </Panel>
      )}
      {request.data && (
        <>
          <Profile profile={request.data} roleLabel={roleLabel} api={api} />
          <Session
            session={request.data.session}
            api={api}
            onSignOut={onSignOut}
            signingOut={signingOut}
          />
        </>
      )}
      <Appearance />
      {exchangeRates && <ExchangeRateSettings api={api} />}
    </div>
  );
}
