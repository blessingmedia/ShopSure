import React from "react";
import {
  Store as StoreIcon,
  Tag,
  Truck,
  Clock,
  Undo2,
  CreditCard,
  ShieldCheck,
  MapPin,
  MoreVertical,
  Box,
  CheckCircle2,
  ChevronRight,
  Eye,
} from "lucide-react";
import {
  PageHeading,
  Panel,
  TextLink,
  StudioImage,
} from "../components/StudioUI";
export function StoreIdentity({ store, onEdit }) {
  return (
    <section className="studio-store-card">
      <div className="studio-store-cover">
        <StudioImage
          image={store.cover}
          alt={`${store.name} fashion studio cover`}
          loading="eager"
        />
        {onEdit && (
          <button
            className="studio-icon-button"
            aria-label="Edit store cover and details"
            onClick={onEdit}
          >
            <MoreVertical size={20} />
          </button>
        )}
      </div>
      <div className="studio-store-identity">
        <div className="studio-store-logo">
          {store.logo ? (
            <StudioImage image={store.logo} alt={`${store.name} logo`} />
          ) : (
            "EB"
          )}
        </div>
        <h2>{store.name}</h2>
        <p className="studio-store-location">
          <MapPin size={14} />
          {store.location}
        </p>
        <p>{store.description}</p>
        <span className="studio-badge studio-store-verified">
          <CheckCircle2 size={13} />
          Approved demo store
        </span>
      </div>
    </section>
  );
}
export default function Store({
  store,
  products,
  collections,
  onSettings,
  onNavigate,
}) {
  const published = products.filter((p) => p.status === "Published");
  const rows = [
    {
      id: "details",
      label: "Storefront details",
      description: "Edit your store name, description, logo and cover",
      Icon: StoreIcon,
    },
    {
      id: "collections",
      label: "Collections",
      description: "Organize products into collections",
      Icon: Tag,
    },
    {
      id: "corridor",
      label: "Delivery corridor",
      description: "View supported coverage and ShopSure collection",
      Icon: Truck,
    },
    {
      id: "hours",
      label: "Business hours",
      description: "Set your collection availability",
      Icon: Clock,
    },
    {
      id: "returns",
      label: "Return policy",
      description: "View platform policy and packaging notes",
      Icon: Undo2,
    },
    {
      id: "payout",
      label: "Payment settings",
      description: "Manage fictional payout preferences",
      Icon: CreditCard,
    },
    {
      id: "review",
      label: "ShopSure review status",
      description: "Review your store and listing approvals",
      Icon: ShieldCheck,
    },
  ];
  return (
    <div className="studio-page">
      <PageHeading
        title="Store"
        description="Manage your public storefront and business settings."
      />
      <StoreIdentity store={store} onEdit={() => onSettings("details")} />
      <Panel
        title="Store performance snapshot"
        action={
          <TextLink onClick={() => onNavigate({ tab: "Insights" })}>
            View insights
          </TextLink>
        }
      >
        <div className="studio-snapshot">
          <button
            onClick={() => onNavigate({ tab: "Products", filter: "Published" })}
          >
            <span className="studio-metric-icon">
              <Box size={22} />
            </span>
            <span>
              <strong>{published.length}</strong>
              <p>Active products</p>
            </span>
          </button>
          <button onClick={() => onSettings("review")}>
            <span className="studio-metric-icon">
              <ShieldCheck size={22} />
            </span>
            <span>
              <strong>Approved</strong>
              <p>Local demo review state</p>
            </span>
          </button>
        </div>
      </Panel>
      <Panel
        title="Featured collections"
        action={
          <TextLink
            onClick={() => onNavigate({ tab: "Store", view: "collections" })}
          >
            Manage
          </TextLink>
        }
      >
        <div className="studio-collections">
          {collections.map((c) => (
            <button
              className="studio-collection"
              key={c.id}
              onClick={() =>
                onNavigate({ tab: "Store", view: "public", collectionId: c.id })
              }
            >
              <StudioImage
                image={
                  c.image ||
                  products.find((p) => c.productIds.includes(p.id))?.image ||
                  store.cover
                }
                alt={c.name}
              />
              <strong>{c.name}</strong>
              <small>
                {published.filter((p) => c.productIds.includes(p.id)).length}{" "}
                products
              </small>
            </button>
          ))}
        </div>
      </Panel>
      <div className="studio-settings-list">
        {rows.map(({ id, label, description, Icon }) => (
          <button
            className="studio-settings-row"
            key={id}
            onClick={() =>
              id === "collections"
                ? onNavigate({ tab: "Store", view: "collections" })
                : onSettings(id)
            }
          >
            <span className="studio-metric-icon">
              <Icon size={20} />
            </span>
            <span>
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      <button
        className="studio-outline-button w-full mt-4"
        onClick={() => onNavigate({ tab: "Store", view: "public" })}
      >
        <Eye size={16} className="inline mr-2" />
        View public store
      </button>
      <p className="studio-demo-caption">
        Store settings and images are saved locally. Approval badges refer to
        this demo fixture only.
      </p>
    </div>
  );
}
