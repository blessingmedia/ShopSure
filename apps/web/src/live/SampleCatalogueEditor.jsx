import React, { useState } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function readMinor(value) {
  const parts = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(value.trim());
  return parts ? Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0")) : 0;
}

function useSave(save, done) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      done(await save());
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }
  return { error, pending, submit };
}

function FormError({ error }) {
  return error && <p role="alert" className="text-sm">{error}</p>;
}

export function SampleProductCreate({ retailers, create, done }) {
  const [id] = useState(() => crypto.randomUUID());
  const [retailerId, setRetailer] = useState("");
  const [name, setName] = useState("");
  const [base, setBase] = useState("");
  const [requiresSize, setRequiresSize] = useState(false);
  const baseMinor = readMinor(base);
  const { pending, error, submit } = useSave(
    () => create({ id, retailerId, name, requiresSize, baseMinor }), done,
  );
  if (!retailers.length) return <p role="status" className="text-sm">Sample products require a sample retailer.</p>;
  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-2 text-sm" htmlFor="sample-retailer">
        Sample retailer
        <Select value={retailerId} onValueChange={setRetailer} disabled={pending}>
          <SelectTrigger id="sample-retailer" size="sm"><SelectValue placeholder="Choose a retailer" /></SelectTrigger>
          <SelectContent>{retailers.map((r) => <SelectItem key={r.id} value={r.id}>{r.display_name}</SelectItem>)}</SelectContent>
        </Select>
      </label>
      <label className="grid gap-2 text-sm">
        Product name
        <Input value={name} onChange={(event) => setName(event.target.value)} disabled={pending} maxLength={80} required />
      </label>
      <label className="grid gap-2 text-sm">
        Base price (USD)
        <Input inputMode="decimal" value={base} onChange={(event) => setBase(event.target.value)} disabled={pending} required />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={requiresSize} onCheckedChange={(value) => setRequiresSize(value === true)} disabled={pending} />
        Product variants require a size
      </label>
      <FormError error={error} />
      <div><Button type="submit" size="sm" disabled={pending || !retailerId || !name.trim() || baseMinor < 1 || baseMinor > 1_000_000}>
        {pending ? "Creating…" : "Create sample product"}
      </Button></div>
    </form>
  );
}

export function SampleProductName({ product, save, done }) {
  const originalName = product.name.replace(/^Sample \| /, "");
  const [name, setName] = useState(originalName);
  const { pending, error, submit } = useSave(() => save({ name, expectedName: product.name }), done);
  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-2 text-sm">
        Product name
        <Input value={name} onChange={(event) => setName(event.target.value)} disabled={pending} maxLength={80} required />
      </label>
      <FormError error={error} />
      <div><Button type="submit" size="sm" disabled={pending || !name.trim() || name.trim() === originalName}>Save name</Button></div>
    </form>
  );
}

export function SampleVariantEditor({ product, save, done }) {
  const [selection, setSelection] = useState("new");
  const variant = product.variants?.find((item) => item.id === selection);
  return (
    <div className="grid gap-3">
      <label className="grid gap-2 text-sm" htmlFor="sample-variant">
        Variant
        <Select value={selection} onValueChange={setSelection}>
          <SelectTrigger id="sample-variant" size="sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="new">New variant</SelectItem>
            {product.variants?.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.size ?? "One size"}{item.sku ? ` · ${item.sku}` : ""}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <VariantForm key={selection} product={product} variant={variant} save={save} done={done} />
    </div>
  );
}

function VariantForm({ product, variant, save, done }) {
  const [id] = useState(() => variant?.id ?? crypto.randomUUID());
  const [sku, setSku] = useState(variant?.sku ?? "");
  const [size, setSize] = useState(variant?.option_size ?? (product.requires_size ? variant?.size ?? "" : ""));
  const [colour, setColour] = useState(variant?.colour ?? "");
  const [price, setPrice] = useState(variant?.base_minor ? (variant.base_minor / 100).toFixed(2) : "");
  const baseMinor = price.trim() ? readMinor(price) : null;
  const { pending, error, submit } = useSave(() => save(id, {
    sku, size: product.requires_size ? size : null, colour, baseMinor, expectedRevision: variant?.revision ?? null,
  }), done);
  const invalid = !sku.trim() || !colour.trim() || (product.requires_size && !size.trim()) ||
    (baseMinor !== null && (baseMinor < 1 || baseMinor > 1_000_000));
  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-2 text-sm">SKU
        <Input value={sku} onChange={(event) => setSku(event.target.value)} disabled={pending} maxLength={40} required />
      </label>
      {product.requires_size && <label className="grid gap-2 text-sm">Size
        <Input value={size} onChange={(event) => setSize(event.target.value)} disabled={pending} maxLength={40} required />
      </label>}
      <label className="grid gap-2 text-sm">Colour
        <Input value={colour} onChange={(event) => setColour(event.target.value)} disabled={pending} maxLength={40} required />
      </label>
      <label className="grid gap-2 text-sm">Variant base price (USD, optional)
        <Input value={price} onChange={(event) => setPrice(event.target.value)} disabled={pending} inputMode="decimal" />
      </label>
      <FormError error={error} />
      <div><Button type="submit" size="sm" disabled={pending || invalid}>{variant ? "Save variant" : "Add variant"}</Button></div>
    </form>
  );
}

export function SampleProductArchive({ save, done }) {
  const [open, setOpen] = useState(false);
  const { pending, error, submit } = useSave(save, () => { setOpen(false); done(); });
  return (
    <AlertDialog open={open} onOpenChange={(value) => { if (!pending) setOpen(value); }}>
      <AlertDialogTrigger asChild><Button type="button" size="sm" variant="outline">Archive sample product</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Archive this sample product?</AlertDialogTitle>
          <AlertDialogDescription>Archiving removes it from the staff catalogue and preserves its database record.</AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={error} />
        <AlertDialogFooter>
          <AlertDialogCancel type="button" size="sm" disabled={pending}>Cancel</AlertDialogCancel>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "Archiving…" : "Archive product"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
