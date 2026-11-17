import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import InquiryDialog from "./components/InquiryDialog";
import { categories, metadata, questions, site, towns, type Inquiry, type Page } from "./site";

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

type IconName =
  | "price"
  | "fit"
  | "route"
  | "bag"
  | "wallet"
  | "card"
  | "cash"
  | "store"
  | "check"
  | "gift"
  | "arrow"
  | "grid"
  | "stock"
  | "order";
function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    price: (
      <>
        <path d="m3 11 8-8h8l2 2v8l-8 8Z" />
        <circle cx="16" cy="8" r="1.3" />
      </>
    ),
    fit: (
      <>
        <path d="m8 3 4 3 4-3 6 5-4 4-2-2v11H8V10l-2 2-4-4Z" />
        <path d="M10 14h4m-4 3h4" />
      </>
    ),
    route: (
      <>
        <circle cx="5" cy="5" r="2" />
        <circle cx="19" cy="19" r="2" />
        <path d="M5 7v7a5 5 0 0 0 5 5h7M11 5h8v8m0-8-9 9" />
      </>
    ),
    bag: (
      <>
        <path d="M5 7h14l2 14H3Z" />
        <path d="M8 9V6a4 4 0 0 1 8 0v3" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 8V5l14-3v3m0 7h4v5h-4a2.5 2.5 0 0 1 0-5Z" />
      </>
    ),
    card: (
      <>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M2 9h20M6 15h4" />
      </>
    ),
    cash: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="1" />
        <circle cx="12" cy="12" r="3" />
        <path d="M5 9h1m12 6h1" />
      </>
    ),
    store: (
      <>
        <path d="M4 10v11h16V10M2 7l3-4h14l3 4v3H2Zm6 14v-7h8v7" />
        <path d="M7 7v3m5-3v3m5-3v3" />
      </>
    ),
    check: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    gift: (
      <>
        <path d="M3 10h18v4H3Zm2 4v7h14v-7M12 10v11" />
        <path d="M12 10C1 9 6 0 10 5l2 5c11-1 6-10 2-5Z" />
      </>
    ),
    arrow: (
      <>
        <path d="M3 12h18m-6-6 6 6-6 6" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    stock: (
      <>
        <path d="m12 2 10 5-10 5L2 7Zm-10 5v10l10 5 10-5V7M12 12v10M7 4.5l10 5" />
      </>
    ),
    order: (
      <>
        <rect x="5" y="4" width="14" height="18" rx="2" />
        <path d="M9 2h6v4H9ZM9 11h6m-6 4h6m-6 4h3" />
      </>
    ),
  };
  return (
    <svg
      className={`icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function Photo({
  name,
  alt,
  className = "",
  priority = false,
}: {
  name: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const widths = name === "hero" ? [480, 900, 1400] : [480, 900];
  return (
    <img
      className={className}
      src={`/images/${name}-900.webp`}
      srcSet={widths.map((w) => `/images/${name}-${w}.webp ${w}w`).join(", ")}
      sizes="(max-width: 700px) 100vw, 50vw"
      width="900"
      height="1350"
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
    />
  );
}

const steps = [
  {
    title: "Discover",
    description: "A local find. A whole new possibility.",
    text: "Explore fashion from participating retailers, find coordinated looks and discover a little beyond your usual places.",
    screen: "home",
    label: "Actual ShopSure Home screen",
    tag: "SUPPLIED FRONTEND · DEMO CONTENT",
  },
  {
    title: "Choose your fit",
    description: "The details that make it yours.",
    text: "See product photographs, the displayed price, available colors and size-selection tools. Look for the measurements that matter to you.",
    screen: "product",
    label: "Actual ShopSure Product Details screen",
    tag: "SUPPLIED FRONTEND · DEMO CONTENT",
  },
  {
    title: "Review your bag",
    description: "A clear look before the next step.",
    text: "The intended bag brings selected items, sizes, colors, quantities and totals together. Nothing should get lost between finding it and ordering it.",
    screen: "",
    label: "Bag journey outline, not an app screenshot",
    tag: "JOURNEY OUTLINE · SCREEN PREVIEW FORTHCOMING",
  },
  {
    title: "Choose how it reaches you",
    description: "Your order. A clearer way home.",
    text: "Review eligible delivery or collection choices and their applicable costs before confirmation. Options depend on approved pilot fulfillment locations.",
    screen: "",
    label: "Fulfillment journey outline, not an app screenshot",
    tag: "PLANNED PILOT · SCREEN PREVIEW FORTHCOMING",
  },
];

function AppShowcase() {
  const [step, setStep] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const item = steps[step];
  function keyNavigate(event: KeyboardEvent, index: number) {
    let next = index;
    if (["ArrowRight", "ArrowDown"].includes(event.key)) next = (index + 1) % 4;
    else if (["ArrowLeft", "ArrowUp"].includes(event.key)) next = (index + 3) % 4;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = 3;
    else return;
    event.preventDefault();
    setStep(next);
    tabs.current[next]?.focus();
  }
  return (
    <section className="showcase section-pad" id="how-it-works" aria-labelledby="showcase-title">
      <div className="section-heading">
        <p className="eyebrow">
          <span>02 /</span> A CLOSER LOOK
        </p>
        <span className="status-pill">AVAILABLE NOW · FRONTEND WALKTHROUGH</span>
      </div>
      <div className="section-intro">
        <h2 id="showcase-title">
          From finding it
          <br />
          to wearing it.
        </h2>
        <p>
          One thoughtful shopping journey,
          <br />
          from discovery to delivery.
        </p>
      </div>
      <div className="showcase-layout">
        <div className="journey-tabs" role="tablist" aria-label="Explore the shopping journey">
          {steps.map((s, i) => (
            <button
              key={s.title}
              role="tab"
              aria-selected={step === i}
              aria-controls={`journey-panel-${i}`}
              id={`journey-tab-${i}`}
              tabIndex={step === i ? 0 : -1}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              onKeyDown={(e) => keyNavigate(e, i)}
              onClick={() => setStep(i)}
              className={step === i ? "active" : ""}
            >
              <span className="step-number">0{i + 1}</span>
              <span>
                <b>{s.title}</b>
                <small>{s.description}</small>
              </span>
              <span className="tab-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          ))}
          <p className="preview-note">
            Real product screens where supplied. Prices, stock and activity shown are demonstration
            data, not live offers.
          </p>
          {site.interactiveDemoUrl && (
            <a
              className="text-link"
              href={site.interactiveDemoUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open the interactive demo <Arrow />
            </a>
          )}
        </div>
        <div
          className="showcase-stage"
          onTouchStart={(e) => {
            start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            if (!start.current) return;
            const dx = e.changedTouches[0].clientX - start.current.x;
            const dy = e.changedTouches[0].clientY - start.current.y;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
              setStep((n) => (n + (dx < 0 ? 1 : 3)) % 4);
            start.current = null;
          }}
        >
          <span className="stage-overline">THE SHOPSURE EXPERIENCE</span>
          <span className="stage-word" aria-hidden="true">
            closer.
          </span>
          <div
            className="screen-holder"
            role="tabpanel"
            id={`journey-panel-${step}`}
            aria-labelledby={`journey-tab-${step}`}
            tabIndex={0}
          >
            {steps.slice(0, 2).map((s, i) => (
              <img
                key={s.screen}
                className={`actual-screen ${step === i ? "screen-active" : ""}`}
                src={`/app/${s.screen}.webp`}
                width="287"
                height="599"
                alt={s.label}
                aria-hidden={step !== i}
                loading="lazy"
              />
            ))}
            {step > 1 && (
              <div className="journey-outline" key={step}>
                <span className="outline-badge">JOURNEY OUTLINE</span>
                <Icon name={step === 2 ? "bag" : "route"} />
                <h3>{step === 2 ? "Everything, in the bag." : "A way that works for you."}</h3>
                <ul>
                  {(step === 2
                    ? [
                        "The items you chose",
                        "Your size and color",
                        "Quantities to review",
                        "A transparent total",
                      ]
                    : [
                        "Eligible delivery routes",
                        "Approved collection locations",
                        "Applicable fulfillment charges",
                        "Review before confirmation",
                      ]
                  ).map((text) => (
                    <li key={text}>
                      <Icon name="check" />
                      {text}
                    </li>
                  ))}
                </ul>
                <p>
                  {step === 2
                    ? "Bag screenshot not supplied."
                    : "Delivery-choice screenshot not supplied."}
                  <br />
                  This explains the planned journey; it is not a live app screen.
                </p>
              </div>
            )}
          </div>
          <div className="stage-navigation">
            <button aria-label="Previous journey step" onClick={() => setStep((n) => (n + 3) % 4)}>
              ←
            </button>
            <span>
              0{step + 1} <i>/ 04</i>
            </span>
            <button aria-label="Next journey step" onClick={() => setStep((n) => (n + 1) % 4)}>
              →
            </button>
          </div>
        </div>
      </div>
      <div className="showcase-caption" aria-live="polite">
        <span>{item.tag}</span>
        <p>{item.text}</p>
      </div>
    </section>
  );
}

function Pilot() {
  const [town, setTown] = useState("Harare");
  const [expanded, setExpanded] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  return (
    <section className="pilot section-pad" id="pilot" aria-labelledby="pilot-title">
      <div className="section-heading">
        <p className="eyebrow">
          <span>03 /</span> STARTING CLOSER TO HOME
        </p>
        <span className="status-pill">{site.pilotLabel}</span>
      </div>
      <div className="section-intro">
        <h2 id="pilot-title">
          From Harare to Gweru.
          <br />
          One connected journey.
        </h2>
        <div>
          <p>Good style shouldn’t depend on where you live.</p>
          <p className="small-copy">
            Discover the potential of connecting participating retailers and shoppers along one
            carefully considered corridor.
          </p>
        </div>
      </div>
      <div className="corridor" role="group" aria-label="Select a pilot town">
        {towns.map((t, i) => (
          <button
            key={t}
            className={town === t ? "selected" : ""}
            aria-pressed={town === t}
            onClick={() => {
              setTown(t);
              setExpanded(true);
            }}
          >
            <span className="town-point">
              <i />
            </span>
            <span className="town-index">0{i + 1}</span>
            <b>{t}</b>
            {i < 5 && (
              <span className="route-direction" aria-hidden="true">
                →
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="pilot-bottom">
        <div className="route-example">
          <span className="eyebrow">AN ILLUSTRATIVE JOURNEY</span>
          <div>
            <p>
              Found in <b>Harare.</b>
            </p>
            <span aria-hidden="true">→</span>
            <p>
              Ordered from <b>Kwekwe.</b>
            </p>
            <span aria-hidden="true">→</span>
            <p>
              Collected in <b>Gweru.</b>
            </p>
          </div>
          <small>An example, not a currently operating route.</small>
        </div>
        <div className="coverage-action">
          <button
            className="text-link"
            aria-expanded={expanded}
            aria-controls="coverage-details"
            onClick={() => {
              setExpanded((e) => !e);
              window.setTimeout(
                () =>
                  details.current?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "auto"
                      : "smooth",
                    block: "nearest",
                  }),
                30,
              );
            }}
          >
            Explore pilot coverage <span aria-hidden="true">{expanded ? "−" : "+"}</span>
          </button>
          <p>Pilot coverage and delivery options vary by location.</p>
        </div>
      </div>
      <div
        className="coverage-details"
        id="coverage-details"
        ref={details}
        hidden={!expanded}
        aria-live="polite"
      >
        <div>
          <span className="eyebrow">YOUR SELECTED TOWN</span>
          <h3>{town}</h3>
        </div>
        <p>
          {town} is included in the initial pilot corridor. Retailer participation, delivery routes
          and collection options are subject to approved fulfillment locations. No street addresses
          or live availability are confirmed on this website.
        </p>
        <span className="status-pill">PLANNED PILOT LOCATION</span>
      </div>
    </section>
  );
}

function RetailerSection({
  onApply,
  standalone = false,
}: {
  onApply: () => void;
  standalone?: boolean;
}) {
  const [screen, setScreen] = useState(0);
  const [guide, setGuide] = useState(false);
  return (
    <section
      className={`retailers section-pad ${standalone ? "retailer-standalone" : ""}`}
      id="retailers"
      aria-labelledby="retailer-title"
    >
      <div className="retailer-copy">
        <p className="eyebrow">FOR THE PEOPLE BEHIND THE CLOTHES</p>
        <h2 id="retailer-title">
          Your next customer
          <br />
          might be in
          <br />
          <em>another town.</em>
        </h2>
        <p>
          Bring your fashion business into a more organized marketplace. Publish products, manage
          sizes and stock, prepare orders and reach shoppers beyond your immediate location.
        </p>
        <div className="retailer-benefits">
          {(
            [
              ["grid", "Your catalog, always organized."],
              ["stock", "Your stock, size by size."],
              ["order", "Your orders, in one workspace."],
            ] as [IconName, string][]
          ).map(([icon, text]) => (
            <div key={text}>
              <Icon name={icon} />
              <span>{text}</span>
            </div>
          ))}
        </div>
        <div className="retailer-actions">
          <button className="button button-light" onClick={onApply}>
            Apply as a retailer <Arrow />
          </button>
          <button
            className="text-link"
            aria-expanded={guide}
            aria-controls="studio-guide"
            onClick={() => setGuide((g) => !g)}
          >
            See how ShopSure Studio works <span aria-hidden="true">{guide ? "−" : "+"}</span>
          </button>
        </div>
        <p className="retailer-note">
          Applications are reviewed before approval. Commercial terms will be shared during
          onboarding.
        </p>
        <div id="studio-guide" className="studio-guide" hidden={!guide}>
          <h3>A workspace for the work behind the look.</h3>
          <ol>
            <li>Apply with your business details and fashion category.</li>
            <li>Following approval, organize listings, product variants and inventory.</li>
            <li>Prepare orders and follow fulfillment activity in Studio.</li>
          </ol>
          <p>
            The supplied screens show a local demo workspace. Prices, inventory and activity are
            simulated.
          </p>
        </div>
        {!standalone && (
          <a className="retailer-page-link" href="/retailers">
            Explore the retailer guide <Arrow />
          </a>
        )}
      </div>
      <div className="studio-stage">
        <div className="studio-heading">
          <span>
            ShopSure <b>Studio</b>
          </span>
          <span>RETAILER WORKSPACE</span>
        </div>
        <div className="studio-screen-wrap">
          <img
            className={screen === 0 ? "studio-active" : ""}
            src="/app/studio.webp"
            alt="Actual ShopSure Studio overview with demo products, stock and orders"
            width="289"
            height="595"
            loading="lazy"
          />
          <img
            className={screen === 1 ? "studio-active" : ""}
            src="/app/studio-orders.webp"
            alt="Actual ShopSure Studio order workspace showing simulated preparation and handoff states"
            width="289"
            height="600"
            loading="lazy"
          />
        </div>
        <div className="studio-controls" role="group" aria-label="Select a Studio preview">
          <button aria-pressed={screen === 0} onClick={() => setScreen(0)}>
            Overview
          </button>
          <button aria-pressed={screen === 1} onClick={() => setScreen(1)}>
            Orders
          </button>
        </div>
        <p>ACTUAL FRONTEND SCREENS · SIMULATED DEMO DATA</p>
      </div>
    </section>
  );
}

function Faq() {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  return (
    <section className="faq section-pad" id="faqs" aria-labelledby="faq-title">
      <div>
        <p className="eyebrow">
          <span>THE DETAILS /</span> GOOD TO KNOW
        </p>
        <h2 id="faq-title">
          A few things <br />
          you might <br />
          be wondering.
        </h2>
        <p className="small-copy">
          Clear answers, including what’s
          <br />
          still being put in place.
        </p>
      </div>
      <div className="faq-list">
        {questions.map((item, i) => (
          <div className={`faq-item ${activeFaq === i ? "faq-open" : ""}`} key={item.q}>
            <h3>
              <button
                aria-expanded={activeFaq === i}
                aria-controls={`faq-${i}`}
                onClick={() => setActiveFaq(activeFaq === i ? null : i)}
              >
                {item.q}
                <span aria-hidden="true">{activeFaq === i ? "−" : "+"}</span>
              </button>
            </h3>
            <div id={`faq-${i}`} hidden={activeFaq !== i}>
              <p>{item.a}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function LegalPage({ page }: { page: "privacy" | "terms" }) {
  return (
    <article className="legal-page section-pad">
      <a className="text-link" href="/">
        ← Back to ShopSure
      </a>
      <p className="eyebrow">SHOPSURE / THE DETAILS</p>
      <h1>
        {page === "privacy" ? "Your information, handled clearly." : "A clear starting point."}
      </h1>
      {page === "privacy" ? (
        <>
          <h2>Privacy Policy — this website</h2>
          <p>
            This notice describes the ShopSure introduction website, not a live commerce service.
            You can explore product demonstrations without creating an account.
          </p>
          <h3>Inquiry details</h3>
          <p>
            When an inquiry form says “Prepare my request,” details stay in the current page’s
            memory. They are not sent to ShopSure, stored in a database or saved in browser storage.
            Downloading a draft saves a text file to your own device. Copying a draft puts it on
            your clipboard. Closing or refreshing the page clears the form.
          </p>
          <p>
            If an online inquiry destination is configured and the form offers “Send my request,”
            only the details you enter and your consent are sent to the configured inquiry service
            to handle your request. Do not submit payment information, identity documents or
            sensitive personal data.
          </p>
          <h3>Hosting, images and fonts</h3>
          <p>
            Images, app screenshots and fonts are served with this website. No advertising trackers,
            social embeds or analytics have been added by ShopSure to this page. The hosting
            provider may process ordinary technical request data to deliver and protect the site.
            Third-party sites you choose to visit have their own privacy practices.
          </p>
          <h3>Your choices</h3>
          <p>
            All inquiry fields are optional to the browsing experience. You may close a form without
            preparing or sending it. Before live account registration opens, ShopSure will publish
            the applicable app privacy notice and the responsible business’s contact details.
          </p>
        </>
      ) : (
        <>
          <h2>Website terms & pilot information</h2>
          <p>
            This site introduces ShopSure, a Zimbabwe-first fashion marketplace in pilot
            preparation. Customer joining and browsing are intended to be free. Product and
            applicable fulfillment charges are separate.
          </p>
          <h3>Demonstrations are not orders</h3>
          <p>
            Application screenshots show a working frontend with demonstration products, prices,
            stock and activity. They are not live offers, completed deliveries or evidence of
            trading volumes. No order or payment can be placed on this website.
          </p>
          <h3>Pilot scope</h3>
          <p>
            The initial pilot corridor is Harare, Norton, Chegutu, Kadoma, Kwekwe and Gweru.
            Retailer participation, fulfillment locations, payment methods, delivery charges and
            service commitments are subject to confirmation. No nationwide delivery network or
            delivery-time guarantee is being represented.
          </p>
          <h3>Retailer applications and inquiries</h3>
          <p>
            Preparing a draft does not submit an application or reserve access. Any future submitted
            retailer application is subject to review. Sales, profits, approval and commercial terms
            are not guaranteed.
          </p>
          <h3>Purchasing terms and returns</h3>
          <p>
            Final purchasing, cancellation, returns and support information will be made available
            before live orders open. Nothing on this website excludes applicable consumer rights.
            These website terms are not a substitute for final transaction terms.
          </p>
        </>
      )}
      <h3>Photography and trademarks</h3>
      <p>
        ShopSure brand and product screenshots were supplied for this website. Editorial photography
        by Etty Fidele, nhlakanipho Ndwandwe, Danijela Prijovic and Bamby Diagne on Unsplash.
        Editorial images illustrate fashion, not confirmed ShopSure inventory or retailer
        endorsements.
      </p>
    </article>
  );
}

export default function App({ page = "home" }: { page?: Page }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<Inquiry | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const [dataSaver, setDataSaver] = useState(false);
  const home = page === "home";
  const prefix = home ? "" : "/";
  const nav = [
    ["How it works", "how-it-works"],
    ["Why ShopSure", "why-shopsure"],
    ["Our pilot", "pilot"],
    ["For retailers", "retailers"],
    ["FAQs", "faqs"],
  ];

  useEffect(() => {
    const m = metadata(page);
    document.title = m.title;
    const metaValues = [
      ["name", "description", m.description],
      ["property", "og:title", m.title],
      ["property", "og:description", m.description],
      ["name", "twitter:title", m.title],
      ["name", "twitter:description", m.description],
      ["property", "og:image", m.socialImage],
      ["property", "og:image:alt", m.socialImageAlt],
      ["name", "twitter:image", m.socialImage],
      ["name", "twitter:image:alt", m.socialImageAlt],
      [
        "name",
        "robots",
        window.location.origin === site.publicOrigin ? m.robots : "noindex, nofollow",
      ],
    ];
    for (const [attribute, key, value] of metaValues) {
      let tag = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attribute, key);
        document.head.append(tag);
      }
      tag.content = value;
    }
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (m.canonical) {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.append(canonical);
      }
      canonical.href = m.canonical;
    } else {
      canonical?.remove();
    }
    const previousUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (m.canonical) {
      const tag = previousUrl || document.createElement("meta");
      tag.setAttribute("property", "og:url");
      tag.content = m.canonical;
      if (!previousUrl) document.head.append(tag);
    } else {
      previousUrl?.remove();
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        if (document.getElementById("mobile-navigation")?.contains(document.activeElement))
          document.querySelector<HTMLButtonElement>(".menu-button")?.focus();
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (connection?.saveData) setDataSaver(true);
    return () => window.removeEventListener("keydown", onKey);
  }, [page]);

  function open(kind: Inquiry) {
    setMenuOpen(false);
    setModal(kind);
  }
  async function share() {
    const url = site.publicOrigin;
    if (!url) return;
    try {
      if (navigator.share)
        await navigator.share({
          title: metadata("home").title,
          text: "Style closer to home. Discover ShopSure.",
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        setShareStatus("ShopSure link copied.");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setShareStatus("Sharing is unavailable. You can copy the page address from your browser.");
    }
  }

  function accessButton(className = "button", text?: string) {
    return site.appDownloadUrl ? (
      <a className={className} href={site.appDownloadUrl} target="_blank" rel="noreferrer">
        {text || "Get the free app"}
        <Arrow />
      </a>
    ) : (
      <button className={className} onClick={() => open("customer")}>
        {text || "Join early access"}
        <Arrow />
      </button>
    );
  }

  return (
    <div className={dataSaver ? "site data-saver" : "site"}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="header">
        <a href="/" className="brand" aria-label="ShopSure home">
          <img src="/brand/shopsure-logo.webp" width="186" height="62" alt="ShopSure" />
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.map(([label, id]) => (
            <a key={id} href={`${prefix}#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          {accessButton("button header-cta")}
          <button
            className={`menu-button ${menuOpen ? "menu-open" : ""}`}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        </div>
        <nav
          id="mobile-navigation"
          className="mobile-nav"
          aria-label="Mobile navigation"
          hidden={!menuOpen}
        >
          {nav.map(([label, id], i) => (
            <a key={id} href={`${prefix}#${id}`} onClick={() => setMenuOpen(false)}>
              <span>0{i + 1}</span>
              {label}
              <Arrow />
            </a>
          ))}
          <p>Style closer to home.</p>
        </nav>
      </header>

      <main id="main-content">
        {home ? (
          <>
            <section className="hero" aria-labelledby="hero-title">
              <div className="hero-content">
                <p className="eyebrow">
                  <i className="status-dot" /> ZIMBABWEAN STYLE. CONNECTED.
                </p>
                <h1 id="hero-title">
                  Great style <br />
                  shouldn’t stop
                  <br />
                  at <em>your town.</em>
                </h1>
                <p className="hero-description">
                  Discover fashion from participating Zimbabwean retailers. Find your fit, know the
                  price, and choose how your order reaches you—all through ShopSure.
                </p>
                <div className="hero-actions">
                  <a className="button" href="#how-it-works">
                    Explore ShopSure <Arrow />
                  </a>
                  <a className="button button-outline" href="#retailers">
                    Sell on ShopSure <Arrow />
                  </a>
                </div>
                <p className="hero-note">
                  <Icon name="check" /> Free for shoppers. Starting along the Harare–Gweru corridor.
                </p>
                <div className="hero-caption">
                  <span>LOCAL FINDS. FURTHER REACH.</span>
                  <a href="#pilot">
                    MEET THE PILOT <span aria-hidden="true">↓</span>
                  </a>
                </div>
              </div>
              <div className="hero-visual">
                <div className="hero-image">
                  <Photo
                    name="hero"
                    alt="Black woman in a contemporary camel tailored blazer against deep green foliage"
                    priority
                  />
                  <span className="image-label">
                    GOOD STYLE.
                    <br />
                    <em>Closer to home.</em>
                  </span>
                  <span className="photo-credit">THE EVERYDAY, WELL DRESSED.</span>
                </div>
                <div className="hero-phone">
                  <img
                    src="/app/home.webp"
                    width="287"
                    height="599"
                    alt="Real ShopSure Home frontend featuring local fashion discovery and product categories"
                    loading="eager"
                  />
                  <span>YOUR NEXT LOOK STARTS HERE.</span>
                </div>
                <div className="hero-location">
                  <Icon name="route" />
                  <span>
                    A little local.
                    <br />
                    <b>A lot of possibility.</b>
                  </span>
                </div>
              </div>
            </section>

            <div className="category-strip">
              <span>FASHION, IN ALL YOUR FORMS.</span>
              <div>
                {categories.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
            </div>

            <section
              className="problem section-pad"
              id="why-shopsure"
              aria-labelledby="problem-title"
            >
              <div className="section-heading">
                <p className="eyebrow">
                  <span>01 /</span> LESS BACK-AND-FORTH. MORE POSSIBILITY.
                </p>
                <span className="section-side-note">MADE FOR REAL-LIFE SHOPPING.</span>
              </div>
              <div className="section-intro">
                <h2 id="problem-title">
                  Finding the look shouldn’t
                  <br />
                  be the hard part.
                </h2>
                <p>
                  The outfit exists. The shop exists. But finding your size, confirming the price
                  and getting it home shouldn’t take endless messages.
                </p>
              </div>
              <div className="benefit-grid">
                {(
                  [
                    ["price", "See the price.", "No need to ask for every product price."],
                    ["fit", "Find your fit.", "Explore available sizes and relevant measurements."],
                    [
                      "route",
                      "Shop beyond your town.",
                      "Discover participating retailers in other pilot locations.",
                    ],
                    [
                      "order",
                      "Know what happens next.",
                      "Clear order details, fulfillment choices and tracking.",
                    ],
                  ] as [IconName, string, string][]
                ).map(([icon, title, text]) => (
                  <article key={title}>
                    <Icon name={icon} />
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="fashion-edit" aria-labelledby="edit-title">
              <div className="edit-heading">
                <p className="eyebrow">A LITTLE INSPIRATION</p>
                <h2 id="edit-title">
                  For all the ways <br />
                  <em>you show up.</em>
                </h2>
                <p>
                  Workdays. Big days. Just-because days.
                  <br />
                  Fashion discovery with room for your style.
                </p>
                <a className="text-link" href="#how-it-works">
                  See the ShopSure experience <Arrow />
                </a>
              </div>
              <div className="edit-card">
                <Photo
                  name="woman"
                  alt="Black woman in a bright tailored blazer and contemporary casual styling"
                />
                <span>01 / THE EVERYDAY EXPRESSION</span>
              </div>
              <div className="edit-card edit-card-lower">
                <Photo
                  name="menswear"
                  alt="Black man wearing a sharply tailored three-piece suit and sunglasses"
                />
                <span>02 / A LITTLE MORE OCCASION</span>
              </div>
              <div className="edit-card edit-card-details">
                <Photo
                  name="details"
                  alt="Neutral sandals, a handbag, sunglasses and a watch styled together"
                />
                <span>03 / THE FINISHING TOUCHES</span>
              </div>
            </section>

            <AppShowcase />
            <Pilot />

            <section className="payments section-pad" aria-labelledby="payment-title">
              <div className="payment-heading">
                <p className="eyebrow">
                  <span>04 /</span> A LITTLE MORE FLEXIBILITY
                </p>
                <h2 id="payment-title">
                  Shopping should fit your life.
                  <br />
                  Including how you pay.
                </h2>
                <p>
                  Clear prices. Transparent totals. Payment choices designed around the way people
                  actually shop.
                </p>
                <span className="status-pill">PLANNED PILOT CAPABILITIES</span>
              </div>
              <div className="payment-options">
                {(
                  [
                    ["wallet", "Mobile money", "Familiar, everyday digital options."],
                    ["card", "Cards", "Digital checkout where supported."],
                    ["cash", "USD cash", "Only where the order supports it."],
                    ["store", "Approved collection", "Payment options shown when eligible."],
                  ] as [IconName, string, string][]
                ).map(([icon, title, text]) => (
                  <div key={title}>
                    <Icon name={icon} />
                    <span>
                      <b>{title}</b>
                      <small>{text}</small>
                    </span>
                  </div>
                ))}
              </div>
              <p className="payment-disclosure">
                Available payment methods will be shown clearly at checkout as the pilot expands. No
                payment-provider partnership or live payment rail is being represented here.
              </p>
            </section>

            <RetailerSection onApply={() => open("retailer")} />

            <section className="trust section-pad" aria-labelledby="trust-title">
              <div className="trust-copy">
                <p className="eyebrow">
                  <span>05 /</span> CLARITY IS A GOOD LOOK
                </p>
                <h2 id="trust-title">
                  Confidence looks
                  <br />
                  good on <em>everyone.</em>
                </h2>
                <div className="trust-principles">
                  {[
                    [
                      "Know what you’re buying.",
                      "Product descriptions, appropriate photos, sizing information and clearer stock details.",
                    ],
                    [
                      "Understand the total.",
                      "Product prices and applicable fulfillment charges shown before confirmation.",
                    ],
                    [
                      "Keep track of your order.",
                      "Order records, updates and ShopSure-managed customer support.",
                    ],
                  ].map(([title, text], i) => (
                    <article key={title}>
                      <span>0{i + 1}</span>
                      <div>
                        <h3>{title}</h3>
                        <p>{text}</p>
                      </div>
                    </article>
                  ))}
                </div>
                <p className="trust-note">
                  These are the standards guiding the pilot. Final returns and support policies will
                  be published before live ordering. Your applicable consumer rights remain
                  unaffected.
                </p>
                {site.returnsPolicyUrl && (
                  <a className="text-link" href={site.returnsPolicyUrl}>
                    Read the returns policy <Arrow />
                  </a>
                )}
              </div>
              <div className="trust-visual">
                <div className="trust-photo">
                  <img
                    src="/images/occasionwear.webp"
                    alt="Fashion editorial portrait of a Black woman in an elegant neutral outfit"
                    width="700"
                    height="1050"
                    loading="lazy"
                  />
                </div>
                <div className="detail-card">
                  <span className="eyebrow">THE DETAILS MATTER.</span>
                  <p>
                    A closer look.
                    <br />A clearer choice.
                  </p>
                  <div>
                    <span>PHOTOS</span>
                    <span>SIZE</span>
                    <span>VARIANT</span>
                    <span>PRICE</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="social section-pad" aria-labelledby="social-title">
              <div className="section-heading">
                <p className="eyebrow">FROM THE FEED TO THE FIT</p>
                {site.instagramUrl && (
                  <a
                    className="text-link"
                    href={site.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    ShopSure on Instagram <Arrow />
                  </a>
                )}
              </div>
              <div className="section-intro">
                <h2 id="social-title">
                  Found us on your feed?
                  <br />
                  Find your next look here.
                </h2>
                <p>
                  Keep the inspiration.
                  <br />
                  Lose the endless message thread.
                </p>
              </div>
              <div className="social-journey">
                <div className="social-inspiration">
                  <Photo
                    name="woman-alt"
                    alt="Fashion inspiration: a woman in an orange blazer standing against a muted wall"
                  />
                  <span>01 / INSTAGRAM DISCOVERY</span>
                </div>
                <div className="social-product">
                  <span className="eyebrow">
                    FROM “LOVE THAT”
                    <br />
                    TO THE ACTUAL DETAILS.
                  </span>
                  <img
                    src="/app/product.webp"
                    alt="Supplied ShopSure product screen with price, color, size guide and product photographs"
                    width="287"
                    height="603"
                    loading="lazy"
                  />
                  <span>02 / PRODUCT VIEW</span>
                </div>
                <div className="social-next">
                  <Icon name="fit" />
                  <h3>
                    Find your size.
                    <br />
                    Make your choice.
                  </h3>
                  <p>
                    A clear product journey, with size selection and checkout designed to happen in
                    the app.
                  </p>
                  <div>
                    <span>03 / SIZE SELECTION</span>
                    <Icon name="arrow" />
                    <span>04 / CHECKOUT IN APP</span>
                  </div>
                  <a className="text-link" href="#how-it-works">
                    Take a closer look <Arrow />
                  </a>
                  <small>
                    Product frontend demonstrated.
                    <br />
                    Live ordering is not open on this website.
                  </small>
                </div>
              </div>
              {site.publicOrigin && (
                <div className="share-row">
                  <button className="text-link" onClick={share}>
                    Share ShopSure <Arrow />
                  </button>
                  <span role="status">{shareStatus}</span>
                </div>
              )}
            </section>

            <section className="diaspora section-pad" aria-labelledby="diaspora-title">
              <div className="diaspora-mark">
                <Icon name="gift" />
                <span>A FUTURE CONNECTION</span>
              </div>
              <div>
                <p className="eyebrow">COMING LATER / NOT PART OF THE INITIAL PILOT</p>
                <h2 id="diaspora-title">
                  Still home,
                  <br />
                  <em>even when you’re far away.</em>
                </h2>
                <p>
                  Imagine finding a fashion gift from local Zimbabwean stock for someone back home.
                  They confirm their size. You choose an eligible way to get it to them. A little
                  thought, felt a little closer.
                </p>
                <div className="future-features">
                  <span>Recipient fit confirmation</span>
                  <span>Local fulfillment</span>
                  <span>Handover confirmation</span>
                </div>
                <button className="text-link" onClick={() => open("customer")}>
                  Join the updates <Arrow />
                </button>
              </div>
            </section>

            <section className="thesis section-pad" aria-labelledby="thesis-title">
              <div className="section-heading">
                <p className="eyebrow">BUILT FOR THE WAY ZIMBABWE SHOPS</p>
                <span className="section-side-note">START LOCALLY. BUILD THOUGHTFULLY.</span>
              </div>
              <h2 id="thesis-title">
                A more connected fashion <br />
                economy starts locally.
              </h2>
              <div className="thesis-points">
                {[
                  [
                    "Aggregated fashion discovery.",
                    "More participating shops, in one considered experience.",
                  ],
                  [
                    "Organized retailer inventory.",
                    "Products and variants with a clearer place to belong.",
                  ],
                  [
                    "Transparent customer journeys.",
                    "Less uncertainty between inspiration and an order.",
                  ],
                  [
                    "Coordinated regional fulfillment.",
                    "A focused corridor before broader expansion.",
                  ],
                ].map(([title, text], i) => (
                  <div key={title}>
                    <span className="thesis-number">0{i + 1}</span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                ))}
              </div>
              <div className="thesis-bottom">
                <p>
                  Product frontend demonstrated. {site.pilotSummary}
                  <br />
                  Broader geographic expansion is a future ambition, not current coverage.
                </p>
                <button className="text-link" onClick={() => open("investor")}>
                  Request an investor briefing <Arrow />
                </button>
              </div>
            </section>

            <Faq />
            <section className="final-cta">
              <div className="final-copy">
                <p className="eyebrow">STYLE CLOSER TO HOME.</p>
                <h2>
                  Your next favorite look
                  <br />
                  could be{" "}
                  <em>
                    closer than
                    <br />
                    you think.
                  </em>
                </h2>
                <p>
                  Discover a better way to connect
                  <br />
                  with fashion across Zimbabwe.
                </p>
                <div>
                  <a className="button button-light" href="#how-it-works">
                    Explore ShopSure <Arrow />
                  </a>
                  <button className="text-link" onClick={() => open("retailer")}>
                    Apply as a retailer <Arrow />
                  </button>
                </div>
                <span>FREE FOR CUSTOMERS. STARTING IN ZIMBABWE.</span>
              </div>
              <div className="final-image">
                <Photo
                  name="hero"
                  alt="Contemporary tailored fashion against a lush forest-green background"
                />
              </div>
            </section>
          </>
        ) : page === "retailers" ? (
          <>
            <div className="retailer-page-intro section-pad">
              <a className="text-link" href="/">
                ← Back to ShopSure
              </a>
              <p className="eyebrow">THE SHOPSURE RETAILER GUIDE</p>
              <h1>
                Your fashion business.
                <br />
                <em>A little further.</em>
              </h1>
              <p>
                Meet the workspace behind a more organized fashion marketplace. Starting with the
                Harare–Gweru pilot, with applications reviewed before approval.
              </p>
              <button className="button" onClick={() => open("retailer")}>
                Apply as a retailer <Arrow />
              </button>
            </div>
            <RetailerSection standalone onApply={() => open("retailer")} />
            <Pilot />
            <Faq />
          </>
        ) : page === "not-found" ? (
          <section className="not-found section-pad" aria-labelledby="not-found-title">
            <p className="eyebrow">404 / A DIFFERENT DIRECTION</p>
            <h1 id="not-found-title">
              We couldn’t find
              <br />
              that page.
            </h1>
            <p>
              The link may have changed, or the address may be incomplete. Let’s get you back to
              something useful.
            </p>
            <div className="not-found-actions">
              <a className="button" href="/">
                Back to ShopSure <Arrow />
              </a>
              <a className="button button-outline" href="/retailers">
                Explore the retailer guide <Arrow />
              </a>
            </div>
          </section>
        ) : (
          <LegalPage page={page} />
        )}
      </main>

      <footer className="footer">
        <div className="footer-top">
          <div className="footer-brand">
            <a href="/" aria-label="ShopSure home">
              <img
                src="/brand/shopsure-logo.webp"
                width="207"
                height="69"
                alt="ShopSure"
                loading="lazy"
              />
            </a>
            <p>Style closer to home.</p>
            <span>
              A Zimbabwe-first fashion marketplace.
              <br />
              {site.pilotSummary} Possibility ahead.
            </span>
          </div>
          <div className="footer-links">
            <div>
              <h3>DISCOVER</h3>
              <a href={`${prefix}#how-it-works`}>How it works</a>
              <a href={`${prefix}#pilot`}>Pilot coverage</a>
              <a href="/retailers">For retailers</a>
              <a href={`${prefix}#faqs`}>FAQs</a>
            </div>
            <div>
              <h3>LET’S CONNECT</h3>
              <button onClick={() => open("contact")}>
                Contact ShopSure <Arrow />
              </button>
              {site.instagramUrl && (
                <a href={site.instagramUrl} target="_blank" rel="noreferrer">
                  Instagram <Arrow />
                </a>
              )}
              <button onClick={() => open("investor")}>
                Investor inquiries <Arrow />
              </button>
              {accessButton("footer-access")}
            </div>
            <div>
              <h3>THE DETAILS</h3>
              <a href="/privacy">Privacy Policy</a>
              <a href="/terms">Terms of Service</a>
              {site.returnsPolicyUrl && <a href={site.returnsPolicyUrl}>Returns information</a>}
              <button
                className="data-saver-toggle"
                aria-pressed={dataSaver}
                onClick={() => setDataSaver((s) => !s)}
              >
                Lightweight view: {dataSaver ? "on" : "off"}
              </button>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ShopSure.</span>
          <p>
            Harare <span>→</span> Norton <span>→</span> Chegutu <span>→</span> Kadoma <span>→</span>{" "}
            Kwekwe <span>→</span> Gweru
          </p>
          <a href="#main-content">BACK TO TOP ↑</a>
        </div>
      </footer>
      {modal && <InquiryDialog key={modal} kind={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
