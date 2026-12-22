import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { requestJson } from "@shopsure/core/services/api-request.js";
import { Badge } from "@/components/reui/badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, Panel, RecordList } from "../control/ControlUI";

const prefix = "/api/trends/editor";
const outfitPath = prefix + "/outfits";
const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const labels = {
  draft: ["Draft", "outline"],
  published: ["Published", "success-light"],
  archived: ["Archived", "secondary"],
};
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function editorRequest(origin, path, { method, body, signal } = {}) {
  const file = body instanceof File;
  return requestJson(new URL(path, origin), {
    credentials: "include",
    method,
    signal,
    ...(body !== undefined && {
      headers: {
        "Content-Type": file ? body.type : "application/json",
        "X-ShopSure-Request": "1",
      },
      body: file ? body : JSON.stringify(body),
    }),
  });
}

function useEditorRead(origin, path, version) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const loadKey = JSON.stringify([origin, path, version, attempt]);
  useEffect(() => {
    const controller = new AbortController();
    editorRequest(origin, path, { signal: controller.signal }).then(
      (data) => !controller.signal.aborted && setResult({ loadKey, data }),
      (error) => !controller.signal.aborted && setResult({ loadKey, error }),
    );
    return () => controller.abort();
  }, [origin, path, loadKey]);
  return [
    result?.loadKey === loadKey ? result : {},
    () => setAttempt((value) => value + 1),
    loadKey,
  ];
}

function useEditorPage(origin, path, version) {
  const [first, refresh, loadKey] = useEditorRead(origin, path, version);
  const [append, setAppend] = useState(null);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), [loadKey]);
  const current = append?.loadKey === loadKey ? append : {};
  const page = current.data ?? first.data;
  async function more() {
    if (!page?.next || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setAppend({ ...current, loadKey, loading: true, error: null });
    const url = new URL(path, origin);
    url.searchParams.set("after", page.next);
    try {
      const next = await editorRequest(origin, url, {
        signal: controller.signal,
      });
      const ids = new Set(page.items.map(({ id }) => id));
      if (!controller.signal.aborted)
        setAppend({
          loadKey,
          data: {
            ...next,
            items: [
              ...page.items,
              ...next.items.filter(({ id }) => !ids.has(id)),
            ],
          },
        });
    } catch (error) {
      if (!controller.signal.aborted)
        setAppend({ ...current, loadKey, loading: false, error });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }
  return { first, page, refresh, current, more };
}

function Problem({ error, retry, retryLabel = "Retry" }) {
  return (
    <div className="grid justify-items-start gap-2">
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
      {retry && (
        <Button type="button" variant="outline" size="sm" onClick={retry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

function LoadingRows({ label }) {
  return (
    <div className="grid gap-2" role="status" aria-label={label}>
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

function MoreButton({ paging, label }) {
  if (paging.current.error)
    return <Problem error={paging.current.error.message} retry={paging.more} />;
  return (
    paging.page?.next && (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={paging.more}
        disabled={paging.current.loading}
      >
        {paging.current.loading ? "Loading more…" : label}
      </Button>
    )
  );
}

function Status({ state }) {
  const [label, variant] = labels[state] ?? labels.draft;
  return <Badge variant={variant}>{label}</Badge>;
}

const columns = [
  { key: "title", title: "Title", width: 240 },
  {
    key: "state",
    title: "Status",
    render: ({ state }) => <Status state={state} />,
  },
];

export function TrendsOutfitEditor({ origin, version }) {
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(0);
  const [{ busy, error }, setCreate] = useState({});
  const draft = useRef(null);
  const newTitle = useRef(null);
  const paging = useEditorPage(origin, outfitPath, version + ":" + count);
  const refresh = () => setCount((value) => value + 1);

  async function create(event) {
    event.preventDefault();
    if (draft.current?.pending || !title.trim()) return;
    const input = {
      id: draft.current?.id ?? crypto.randomUUID(),
      title: draft.current?.title ?? title.trim(),
    };
    draft.current = { ...input, pending: true };
    setCreate({ busy: true });
    try {
      const outfit = await editorRequest(origin, outfitPath, {
        method: "POST",
        body: input,
      });
      draft.current = null;
      setTitle("");
      setSelected({ id: outfit.id });
      refresh();
      setCreate({});
      toast.success("Outfit draft created");
    } catch (failure) {
      draft.current = failure.outcomeUnknown ? input : null;
      setCreate({ error: failure.message });
    }
  }

  return (
    <div className="grid gap-6">
      <Panel
        title="Outfits"
        description="Create drafts and manage published looks."
      >
        <div className="grid justify-items-start gap-4">
          <form
            onSubmit={create}
            className="flex w-full flex-wrap items-end gap-2"
          >
            <label className="grid max-w-full flex-1 gap-1 text-sm sm:max-w-xs">
              New outfit title
              <Input
                ref={newTitle}
                value={title}
                required
                maxLength={100}
                onChange={(event) => setTitle(event.target.value)}
                disabled={busy || Boolean(draft.current)}
              />
            </label>
            <Button type="submit" size="sm" disabled={!title.trim() || busy}>
              {busy
                ? "Creating…"
                : draft.current
                  ? "Retry creating draft"
                  : "Create draft"}
            </Button>
          </form>
          {error && <Problem error={error} />}
          {paging.first.error ? (
            <Problem
              error={paging.first.error.message}
              retry={paging.refresh}
            />
          ) : paging.page ? (
            <div className="grid w-full min-w-0 justify-items-start gap-3">
              <RecordList
                columns={columns}
                rows={paging.page.items}
                label="Trends outfits"
                selected={selected?.id}
                onSelect={(id) => setSelected({ id })}
                paginate={false}
                emptyAction={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => newTitle.current?.focus()}
                  >
                    Name your first outfit
                  </Button>
                }
              />
              <MoreButton paging={paging} label="Load more outfits" />
            </div>
          ) : (
            <LoadingRows label="Loading outfits" />
          )}
        </div>
      </Panel>
      {selected && (
        <OutfitDetail
          key={selected.id}
          id={selected.id}
          origin={origin}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

function OutfitDetail({ id, origin, onChanged }) {
  const [read, retry, loadKey] = useEditorRead(origin, outfitPath + "/" + id);
  if (read.data)
    return (
      <OutfitForm
        key={loadKey}
        initial={read.data}
        origin={origin}
        reload={retry}
        onChanged={onChanged}
      />
    );
  return (
    <Panel title="Outfit details">
      {read.error ? (
        <Problem error={read.error.message} retry={retry} />
      ) : (
        <LoadingRows label="Loading outfit details" />
      )}
    </Panel>
  );
}

function formFor({ title, items }) {
  return { title, items };
}

function editableFields({ title, items }) {
  return {
    title: title.trim(),
    items: items.map(({ product_id, photo_key, x, y }) => ({
      product_id,
      photo_key,
      x,
      y,
    })),
  };
}

function OutfitForm({ initial, origin, reload, onChanged }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(() => formFor(initial));
  const [active, setActive] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [working, setWorking] = useState("");
  const [problem, setProblem] = useState(null);
  const [needsReload, setNeedsReload] = useState(false);
  const busy = useRef(false);
  const url = outfitPath + "/" + saved.id;
  const isDraft = saved.state === "draft";
  const locked = Boolean(working) || needsReload;
  const dirty =
    JSON.stringify(editableFields(draft)) !==
    JSON.stringify(editableFields(saved));
  const chosen = draft.items.find((item) => item.product_id === active);
  const publishable =
    saved.photo &&
    saved.items.length >= 2 &&
    saved.items.every(({ product }) => product.available);
  const canPublish = publishable && !dirty && !locked;

  async function mutate(action, body, options = {}) {
    if (busy.current || needsReload) return;
    busy.current = true;
    setWorking(action);
    setProblem(null);
    try {
      const next = await editorRequest(origin, url + (options.path ?? ""), {
        method: options.method ?? "POST",
        body,
      });
      setSaved(next);
      if (!options.keepDraft) setDraft(formFor(next));
      setConfirm(null);
      onChanged();
      toast.success(
        {
          save: "Draft saved",
          photo: "Editorial photo saved",
          publish: "Outfit published",
          unpublish: "Outfit returned to draft",
          archive: "Outfit archived",
        }[action],
      );
    } catch (error) {
      setConfirm(null);
      if (error.code === "trends_outfit_product_unavailable")
        setProblem(
          "A product is no longer eligible. Check its catalogue status and replace it before publishing.",
        );
      else {
        setProblem(error.message);
        setNeedsReload(error.status === 409 || error.outcomeUnknown === true);
      }
    } finally {
      busy.current = false;
      setWorking("");
    }
  }

  const changeItems = (items) =>
    setDraft((previous) => ({ ...previous, items }));
  function add(product) {
    if (
      draft.items.length >= 6 ||
      draft.items.some(({ product_id }) => product_id === product.id)
    )
      return;
    changeItems([
      ...draft.items,
      { product_id: product.id, photo_key: null, x: 0.5, y: 0.5, product },
    ]);
    setActive(product.id);
  }
  function move(index, direction) {
    const items = [...draft.items];
    const next = index + direction;
    [items[index], items[next]] = [items[next], items[index]];
    changeItems(items);
  }
  function position(next) {
    if (!active || locked) return;
    changeItems(
      draft.items.map((item) =>
        item.product_id === active ? { ...item, ...next } : item,
      ),
    );
  }
  function upload(file) {
    if (!file || locked) return;
    if (
      !photoTypes.includes(file.type) ||
      !file.size ||
      file.size > 5 * 1024 * 1024
    ) {
      setProblem("Choose a JPEG, PNG or WebP image no larger than 5 MiB.");
      return;
    }
    void mutate("photo", file, {
      method: "PUT",
      path: "/photo/" + saved.revision,
      keepDraft: true,
    });
  }

  return (
    <Panel
      title={saved.title}
      description="Arrange products and position their hotspots."
      action={<Status state={saved.state} />}
    >
      <div className="grid gap-6">
        {problem && (
          <Problem
            error={problem}
            retry={needsReload ? reload : undefined}
            retryLabel="Reload outfit"
          />
        )}
        {isDraft && (
          <label className="grid max-w-md gap-1 text-sm">
            Outfit title
            <Input
              value={draft.title}
              maxLength={100}
              required
              disabled={locked}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="grid content-start gap-3">
            <h3 className="text-sm font-semibold">Editorial photo</h3>
            {isDraft && (
              <label className="grid max-w-md gap-1 text-sm">
                <span className="flex items-center gap-1">
                  <ImagePlus className="size-4" aria-hidden="true" />
                  {saved.photo ? "Replace photo" : "Upload photo"}
                </span>
                <Input
                  type="file"
                  accept={photoTypes.join(",")}
                  disabled={locked}
                  onChange={(event) => {
                    upload(event.target.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
                <span className="text-xs text-muted-foreground">
                  JPEG, PNG or WebP, up to 5 MiB.
                </span>
              </label>
            )}
            {working === "photo" && (
              <p role="status" className="text-sm">
                Uploading photo…
              </p>
            )}
            {saved.photo ? (
              <PhotoCanvas
                key={saved.photo.url}
                origin={origin}
                photo={saved.photo}
                items={draft.items}
                active={active}
                position={position}
                interactive={isDraft && !locked && Boolean(chosen)}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Add a photo to position hotspots on the look.
              </p>
            )}
            {isDraft && chosen && saved.photo && (
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["x", "Horizontal position"],
                  ["y", "Vertical position"],
                ].map(([key, label]) => (
                  <label key={key} className="grid gap-1 text-sm">
                    {label} (%)
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      disabled={locked}
                      value={Number((chosen[key] * 100).toFixed(2))}
                      onChange={(event) =>
                        position({
                          [key]: clamp(Number(event.target.value) / 100),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            )}
          </section>
          <section className="grid min-w-0 content-start gap-4">
            <div className="grid gap-1">
              <h3 className="text-sm font-semibold">Outfit products</h3>
              <p className="text-xs text-muted-foreground">
                {draft.items.length} of 6 products. Select a product to position
                its hotspot.
              </p>
            </div>
            {!draft.items.length && (
              <p className="text-sm text-muted-foreground">
                Choose products from the catalogue below.
              </p>
            )}
            <ol className="grid divide-y divide-border">
              {draft.items.map((item, index) => (
                <li key={item.product_id} className="grid gap-2 py-2">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <ProductImage
                        origin={origin}
                        imageKey={item.photo_key ?? item.product.image_key}
                      />
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">
                          {index + 1}. {item.product.name}
                        </p>
                        {!item.product.available && (
                          <Badge variant="warning-light">Unavailable</Badge>
                        )}
                      </div>
                    </div>
                    {isDraft && (
                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          variant={
                            active === item.product_id ? "secondary" : "outline"
                          }
                          size="sm"
                          aria-label={"Position " + item.product.name}
                          aria-pressed={active === item.product_id}
                          disabled={locked}
                          onClick={() => setActive(item.product_id)}
                        >
                          Position
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={"Move " + item.product.name + " up"}
                          disabled={locked || !index}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={"Move " + item.product.name + " down"}
                          disabled={locked || index + 1 === draft.items.length}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={locked}
                          aria-label={"Remove " + item.product.name}
                          onClick={() =>
                            changeItems(
                              draft.items.filter(
                                ({ product_id }) =>
                                  product_id !== item.product_id,
                              ),
                            )
                          }
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {isDraft && (
              <ProductPicker
                origin={origin}
                added={draft.items}
                disabled={locked || draft.items.length >= 6}
                add={add}
              />
            )}
          </section>
        </div>
        {isDraft && !publishable && (
          <p className="text-sm text-muted-foreground">
            Publishing requires an editorial photo and two or more available
            products.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {isDraft && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={locked || !dirty || !draft.title.trim()}
                onClick={() =>
                  mutate(
                    "save",
                    { revision: saved.revision, ...editableFields(draft) },
                    { method: "PUT" },
                  )
                }
              >
                {working === "save" ? "Saving…" : "Save draft"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canPublish}
                onClick={() =>
                  mutate(
                    "publish",
                    { revision: saved.revision },
                    { path: "/publish" },
                  )
                }
              >
                {working === "publish" ? "Publishing…" : "Publish outfit"}
              </Button>
              {dirty && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={locked}
                  onClick={() => setDraft(formFor(saved))}
                >
                  Discard edits
                </Button>
              )}
            </>
          )}
          {saved.state === "published" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked}
              onClick={() => setConfirm("unpublish")}
            >
              Unpublish outfit
            </Button>
          )}
          {saved.state !== "archived" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={locked || dirty}
              onClick={() => setConfirm("archive")}
            >
              Archive outfit
            </Button>
          )}
        </div>
      </div>
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && !working && setConfirm(null)}
      >
        <AlertDialogContent
          onEscapeKeyDown={(event) => working && event.preventDefault()}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "archive" ? "Archive outfit?" : "Unpublish outfit?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "archive"
                ? "The outfit will leave Trends and be kept as an archived record."
                : "The outfit will leave Trends and return to your drafts."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(working)}>
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(working)}
              onClick={() =>
                mutate(
                  confirm,
                  { revision: saved.revision },
                  { path: "/" + confirm },
                )
              }
            >
              {working
                ? "Saving…"
                : confirm === "archive"
                  ? "Archive outfit"
                  : "Unpublish outfit"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function PhotoCanvas({ origin, photo, items, active, position, interactive }) {
  const [src, setSrc] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const lifetime = new AbortController();
    let objectUrl;
    const timeout = setTimeout(() => lifetime.abort(), 12000);
    const url = new URL(photo.url, origin);
    async function fetchPhoto() {
      try {
        if (
          url.origin !== new URL(origin).origin ||
          !url.pathname.startsWith(outfitPath + "/")
        )
          throw new Error("Invalid photo URL");
        const response = await fetch(url, {
          credentials: "include",
          signal: lifetime.signal,
          cache: "no-store",
        });
        if (
          !response.ok ||
          !photoTypes.includes(response.headers.get("content-type"))
        )
          throw new Error("Invalid photo response");
        const blob = await response.blob();
        if (!lifetime.signal.aborted) {
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        }
      } catch {
        if (!disposed) setError("Could not load the editorial photo.");
      } finally {
        clearTimeout(timeout);
      }
    }
    let disposed = false;
    void fetchPhoto();
    return () => {
      disposed = true;
      lifetime.abort();
      clearTimeout(timeout);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [origin, photo.url, attempt]);

  if (error)
    return (
      <Problem
        error={error}
        retry={() => {
          setError("");
          setSrc("");
          setAttempt((value) => value + 1);
        }}
      />
    );
  const imageStyle = { aspectRatio: photo.width + "/" + photo.height };
  if (!src)
    return (
      <Skeleton
        role="status"
        aria-label="Loading editorial photo"
        className="w-full max-w-lg"
        style={imageStyle}
      />
    );
  return (
    <div className="relative isolate w-full max-w-lg" style={imageStyle}>
      <img
        src={src}
        width={photo.width}
        height={photo.height}
        onError={() => setError("Could not display the editorial photo.")}
        alt="Editorial outfit with numbered product hotspots"
        className="block size-full"
      />
      {interactive && (
        <button
          type="button"
          className="absolute inset-0 z-10 cursor-crosshair focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Place selected product hotspot on the editorial photo"
          onClick={(event) => {
            if (!event.detail) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            position({
              x: clamp((event.clientX - bounds.left) / bounds.width),
              y: clamp((event.clientY - bounds.top) / bounds.height),
            });
          }}
        />
      )}
      {items.map(({ product_id, x, y }, index) => (
        <span
          key={product_id}
          aria-hidden="true"
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
          style={{ left: x * 100 + "%", top: y * 100 + "%" }}
        >
          <Badge
            variant={active === product_id ? "primary" : "outline"}
            className="bg-background text-foreground"
          >
            {index + 1}
          </Badge>
        </span>
      ))}
    </div>
  );
}

function ProductImage({ origin, imageKey }) {
  const [failed, setFailed] = useState(false);
  if (!imageKey || failed)
    return (
      <ImagePlus
        className="size-8 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    );
  return (
    <img
      key={imageKey}
      alt=""
      width="40"
      height="40"
      className="size-10 shrink-0 bg-muted object-contain"
      loading="lazy"
      onError={() => setFailed(true)}
      src={
        new URL("/media/" + encodeURIComponent(imageKey) + "/thumb", origin)
          .href
      }
    />
  );
}

function ProductPicker({ origin, added, disabled, add }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const paging = useEditorPage(
    origin,
    prefix + "/products?" + new URLSearchParams({ q: search }),
  );
  const chosen = new Set(added.map(({ product_id }) => product_id));
  return (
    <div className="grid justify-items-start gap-3">
      <form
        className="flex w-full flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (search === query.trim()) paging.refresh();
          else setSearch(query.trim());
        }}
      >
        <label className="grid min-w-0 flex-1 gap-1 text-sm">
          Search catalogue products
          <Input
            type="search"
            maxLength={100}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Button type="submit" variant="outline" size="sm">
          Search
        </Button>
      </form>
      {paging.first.error ? (
        <Problem error={paging.first.error.message} retry={paging.refresh} />
      ) : !paging.page ? (
        <div className="w-full">
          <LoadingRows label="Loading catalogue products" />
        </div>
      ) : paging.page.items.length ? (
        <>
          <ul className="grid w-full divide-y divide-border">
            {paging.page.items.map((product) => (
              <li
                key={product.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ProductImage origin={origin} imageKey={product.image_key} />
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">
                      {product.name}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {dollars.format(product.price_minor / 100)}
                      {!product.available && " · Out of stock"}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={"Add " + product.name}
                  disabled={disabled || chosen.has(product.id)}
                  onClick={() => add(product)}
                >
                  {chosen.has(product.id) ? "Added" : "Add"}
                </Button>
              </li>
            ))}
          </ul>
          <MoreButton paging={paging} label="Load more products" />
        </>
      ) : (
        <Empty
          title="No matching products"
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setQuery("");
                search ? setSearch("") : paging.refresh();
              }}
            >
              Show all products
            </Button>
          }
        >
          Search for a currently published catalogue product.
        </Empty>
      )}
    </div>
  );
}
