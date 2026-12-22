import React, { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

export const collectionRatesPath = "/api/admin/pilot-collection-rates";

function units(value, decimals, ceiling = 1000000) {
  const match = new RegExp(`^(\\d{1,5})(?:\\.(\\d{1,${decimals}}))?$`).exec(
    value.trim(),
  );
  if (!match) return null;
  const result =
    Number(match[1]) * 10 ** decimals +
    Number((match[2] ?? "").padEnd(decimals, "0"));
  return result <= ceiling ? result : null;
}

function decimal(value, decimals) {
  if (value == null) return "";
  return (value / 10 ** decimals).toFixed(decimals);
}

function NumericField({ label, value, update, disabled, precision }) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <Input
        value={value}
        inputMode="decimal"
        maxLength={6 + precision}
        required
        disabled={disabled}
        onChange={(event) => update(event.target.value)}
      />
    </label>
  );
}

export function PilotCollectionRates({
  data,
  update,
  request,
  refresh,
  openDirectory,
}) {
  const [centreId, selectCentre] = useState("");
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);
  const locked = useRef(false);
  const { centres, tariff } = data;
  const centre = centres.find(({ id }) => id === centreId);
  const stale =
    failure?.code === "collection_rates_changed" || failure?.outcomeUnknown;

  async function save(body) {
    if (locked.current || stale) return;
    locked.current = true;
    setPending(true);
    setFailure(null);
    try {
      const { revision } = await request(collectionRatesPath, {
        ...body,
        expected_revision: tariff.revision,
      });
      update((previous) => {
        const tariff = { ...previous.tariff, revision };
        if (body.type === "tariff") {
          tariff.per_km_milli_minor = body.per_km_milli_minor;
          tariff.base_minor = body.base_minor;
          tariff.minimum_minor = body.minimum_minor;
        }
        return {
          tariff,
          centres:
            body.type === "destination"
              ? previous.centres.map((item) =>
                  item.id === body.centre_id
                    ? {
                        ...item,
                        city: body.city,
                        fixed_minor: body.fixed_minor,
                      }
                    : item,
                )
              : previous.centres,
        };
      });
      toast.success("Collection pricing saved.");
    } catch (error) {
      setFailure(error);
      toast.error(
        error.code === "collection_rates_changed"
          ? "Collection pricing changed in another session."
          : "Collection pricing could not be confirmed.",
      );
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      {failure && (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className="text-sm text-destructive">
            {stale
              ? "Reload the current prices before making another change."
              : "Check the settings and try saving again."}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            Reload rates
          </Button>
        </div>
      )}
      <DefaultTariff
        key={`${tariff.per_km_milli_minor}-${tariff.base_minor}-${tariff.minimum_minor}`}
        tariff={tariff}
        disabled={pending || Boolean(stale)}
        save={save}
      />
      <Separator />
      {centres.length === 0 ? (
        <div className="grid justify-items-start gap-2">
          <p className="text-sm">
            Create a pickup centre to assign it a city and shipping price.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={openDirectory}
          >
            Go to pickup centres
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          <Select
            value={centreId}
            onValueChange={selectCentre}
            disabled={pending}
          >
            <SelectTrigger aria-label="Collection destination" size="sm">
              <SelectValue placeholder="Choose a collection centre" />
            </SelectTrigger>
            <SelectContent>
              {centres.map(({ id, name, city }) => (
                <SelectItem key={id} value={id}>
                  {city ? `${name} · ${city}` : name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {centre && (
            <>
              <Destination
                key={`${centre.id}-${centre.city}-${centre.fixed_minor}`}
                centre={centre}
                disabled={pending || Boolean(stale)}
                save={save}
              />
              {centre.fixed_minor == null && (
                <Distances
                  key={centre.id}
                  centre={centre}
                  origins={centres.filter(
                    (item) => item.id !== centre.id && item.active,
                  )}
                  revision={tariff.revision}
                  disabled={pending || Boolean(stale)}
                  request={request}
                  save={save}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function DefaultTariff({ tariff, save, disabled }) {
  const [distanceRate, setDistanceRate] = useState(
    decimal(tariff.per_km_milli_minor, 5),
  );
  const [base, setBase] = useState(decimal(tariff.base_minor, 2));
  const [minimum, setMinimum] = useState(decimal(tariff.minimum_minor, 2));
  const rateUnits = units(distanceRate, 5);
  const baseUnits = units(base, 2);
  const minimumUnits = units(minimum, 2);
  const valid = [rateUnits, baseUnits, minimumUnits].every(
    (value) => value != null,
  );
  const changed =
    rateUnits !== tariff.per_km_milli_minor ||
    baseUnits !== tariff.base_minor ||
    minimumUnits !== tariff.minimum_minor;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && changed && !disabled)
          void save({
            type: "tariff",
            per_km_milli_minor: rateUnits,
            base_minor: baseUnits,
            minimum_minor: minimumUnits,
          });
      }}
    >
      <div className="grid gap-1">
        <h3 className="text-sm font-medium">Default distance tariff</h3>
        <p className="text-xs text-muted-foreground">
          Shipping is the base charge plus the measured distance charge, with at
          least the minimum.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <NumericField
          label="USD per kilometre"
          value={distanceRate}
          update={setDistanceRate}
          disabled={disabled}
          precision={5}
        />
        <NumericField
          label="Base charge in USD"
          value={base}
          update={setBase}
          disabled={disabled}
          precision={2}
        />
        <NumericField
          label="Minimum in USD"
          value={minimum}
          update={setMinimum}
          disabled={disabled}
          precision={2}
        />
      </div>
      {!valid && (
        <p className="text-xs text-muted-foreground">
          Enter non-negative amounts. Use up to five decimal places for the
          per-kilometre rate.
        </p>
      )}
      <div>
        <Button
          type="submit"
          size="sm"
          disabled={disabled || !valid || !changed}
        >
          Save default tariff
        </Button>
      </div>
    </form>
  );
}

function Destination({ centre, save, disabled }) {
  const [city, setCity] = useState(centre.city ?? "");
  const [mode, setMode] = useState(
    centre.fixed_minor == null ? "distance" : "fixed",
  );
  const [fixed, setFixed] = useState(decimal(centre.fixed_minor, 2));
  const price = mode === "fixed" ? units(fixed, 2) : null;
  const valid = Boolean(city.trim()) && (mode === "distance" || price != null);
  const changed = city.trim() !== centre.city || price !== centre.fixed_minor;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && changed && !disabled)
          void save({
            type: "destination",
            centre_id: centre.id,
            city: city.trim(),
            fixed_minor: price,
          });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">{centre.name}</h3>
        <Badge variant={centre.active ? "success-light" : "outline"}>
          {centre.active ? "Open" : "Closed"}
        </Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">
          Customer collection city
          <Input
            value={city}
            maxLength={80}
            required
            disabled={disabled}
            onChange={(event) => setCity(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Pricing method
          <Select value={mode} onValueChange={setMode} disabled={disabled}>
            <SelectTrigger size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="distance">Default distance rate</SelectItem>
              <SelectItem value="fixed">Fixed shipping price</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {mode === "fixed" && (
          <NumericField
            label="Fixed price in USD"
            value={fixed}
            update={setFixed}
            disabled={disabled}
            precision={2}
          />
        )}
      </div>
      <div>
        <Button
          type="submit"
          size="sm"
          disabled={disabled || !valid || !changed}
        >
          Save centre pricing
        </Button>
      </div>
    </form>
  );
}

function Distances({ centre, origins, revision, disabled, request, save }) {
  const [state, setState] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  const [origin, setOrigin] = useState("");
  const [distance, setDistance] = useState("");
  const fieldId = useId();
  const metres = units(distance, 3, 5000000);
  const current = state.routes?.find((route) => route.origin_id === origin);
  useEffect(() => {
    let current = true;
    setState((previous) => ({ ...previous, loading: true, failure: false }));
    request(`${collectionRatesPath}/${centre.id}`).then(
      ({ routes }) => {
        if (current) setState({ routes, loading: false });
      },
      () => {
        if (current) setState({ failure: true, loading: false });
      },
    );
    return () => {
      current = false;
    };
  }, [centre.id, request, retry, revision]);

  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <h3 className="text-sm font-medium">Fulfilment routes</h3>
        <p className="text-xs text-muted-foreground">
          Enter measured road distances to this centre. Shipping between the
          same hub and centre uses zero kilometres.
        </p>
      </div>
      {state.loading && <Skeleton className="h-12 w-full" />}
      {state.failure && (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className="text-sm text-destructive">
            Route distances could not be loaded.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry routes
          </Button>
        </div>
      )}
      {state.routes && !state.loading && (
        <>
          {state.routes.length > 0 ? (
            <ul className="grid gap-1 text-sm">
              {state.routes.map((route) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2"
                  key={route.origin_id}
                >
                  <span>{route.origin_name}</span>
                  <span className="tabular-nums">
                    {Number((route.distance_m / 1000).toFixed(3))} km
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Add a route from another open centre to offer it as a fulfilment
              hub.
            </p>
          )}
          {origins.length > 0 && (
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (
                  origin &&
                  metres > 0 &&
                  metres !== current?.distance_m &&
                  !disabled
                )
                  void save({
                    type: "route",
                    centre_id: centre.id,
                    origin_id: origin,
                    distance_m: metres,
                  });
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1 text-sm">
                  <span id={fieldId}>Origin fulfilment hub</span>
                  <Select
                    value={origin}
                    disabled={disabled}
                    onValueChange={(value) => {
                      setOrigin(value);
                      setDistance(
                        decimal(
                          state.routes.find(
                            (route) => route.origin_id === value,
                          )?.distance_m,
                          3,
                        ),
                      );
                    }}
                  >
                    <SelectTrigger aria-labelledby={fieldId} size="sm">
                      <SelectValue placeholder="Choose a hub" />
                    </SelectTrigger>
                    <SelectContent>
                      {origins.map(({ id, name }) => (
                        <SelectItem key={id} value={id}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <NumericField
                  label="Road distance in km"
                  value={distance}
                  update={setDistance}
                  disabled={disabled || !origin}
                  precision={3}
                />
              </div>
              {origin && (metres === null || metres < 1) && (
                <p className="text-xs text-muted-foreground">
                  Enter a distance from 0.001 to 5,000 km.
                </p>
              )}
              <div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    disabled ||
                    !origin ||
                    metres == null ||
                    metres < 1 ||
                    metres === current?.distance_m
                  }
                >
                  Save route distance
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
