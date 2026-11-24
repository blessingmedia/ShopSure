import React, { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RecordList } from "../control/ControlUI";

const path = "/api/pilot/centres";
const columns = [
  { key: "name", title: "Pickup centre" },
  {
    key: "active",
    title: "Status",
    render: (centre) => (centre.active ? "Open" : "Closed"),
  },
];

export function PilotPickupCentres({ centres, request, refresh }) {
  const [selected, select] = useState("");
  const centre = centres.find(({ id }) => id === selected);
  return (
    <div className="grid gap-4">
      <RecordList
        rows={centres}
        columns={columns}
        selected={selected}
        onSelect={select}
        label="Pickup centres"
      />
      {centre && (
        <CentreForm
          key={centre.id + centre.name + centre.active}
          centre={centre}
          request={request}
          refresh={refresh}
        />
      )}
      <CentreForm request={request} refresh={refresh} />
    </div>
  );
}

function CentreForm({ centre, request, refresh }) {
  const inputId = useId();
  const activeId = useId();
  const key = useRef(null);
  const lock = useRef(false);
  const [name, setName] = useState(centre?.name ?? "");
  const [active, setActive] = useState(centre?.active ?? true);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [stale, setStale] = useState(false);
  const changed = name.trim() !== centre?.name || active !== centre?.active;

  async function save(event) {
    event.preventDefault();
    if (lock.current || !name.trim() || !changed || stale) return;
    lock.current = true;
    setPending(true);
    setProblem("");
    try {
      if (centre) {
        await request(path + "/" + centre.id, {
          name: name.trim(),
          active,
          expected: { name: centre.name, active: centre.active },
        });
      } else {
        key.current ??= crypto.randomUUID();
        await request(path, { name: name.trim(), key: key.current });
        key.current = null;
        setName("");
      }
      refresh();
    } catch (failure) {
      if (failure.code === "pickup_site_in_use") {
        setProblem("This centre has an active assignment or order.");
      } else if (
        failure.code === "pickup_site_changed" ||
        failure.outcomeUnknown
      ) {
        setStale(true);
        setProblem("Refresh the centre directory to check its current state.");
      } else {
        setProblem("The centre could not be saved. Retry when ready.");
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {centre ? "Edit pickup centre" : "Create pickup centre"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3">
          <label htmlFor={inputId} className="text-sm">
            Centre name
          </label>
          <Input
            id={inputId}
            value={name}
            maxLength={80}
            disabled={pending || stale}
            onChange={(event) => setName(event.target.value)}
            required
          />
          {centre && (
            <div className="flex items-center gap-2">
              <Checkbox
                id={activeId}
                checked={active}
                disabled={pending || stale}
                onCheckedChange={(checked) => setActive(checked === true)}
              />
              <label htmlFor={activeId} className="text-sm">
                Open for pickup
              </label>
            </div>
          )}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <div>
            {stale ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={refresh}
              >
                Refresh centres
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={pending || !name.trim() || !changed}
              >
                {pending ? "Saving…" : centre ? "Save centre" : "Create centre"}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
