import BrandLogo from "../components/BrandLogo";
import { useCatalog } from "../studio/CatalogProvider";
import CatalogFilters from "../components/CatalogFilters";
import { filterCatalog, emptyFilters } from "../domain/discovery";
import useScreenState from "../hooks/useScreenState";
import { CurrencySwitch, CurrencyNotice } from "../components/Currency";
import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  MapPin,
  Search,
  ScanLine,
  Flame,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { ASSET, categories} from "../data/catalog";
import { CategoryIcon, TopButton, tap } from "../components/UI";
import ProductCard from "../components/ProductCard";

function FeatureBanner({ index, onAction }) {
  return (
    <div className="relative h-[155px] sm:h-[176px] rounded-[17px] overflow-hidden">
      <AnimatePresence mode="sync" initial={false}>
        {index === 0 ? (
          <motion.div
            key="one"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 1 }}
            transition={{ duration: 0.28 }}
            className="absolute inset-0"
          >
            <img
              src={`${ASSET}editorial.webp`}
              alt="The Emerald Edit"
              className="absolute right-0 top-0 w-[48%] h-full object-cover object-top"
            />
            <div className="hero-copy">
              <span>THE LOCAL EDIT</span>
              <h2>
                Fresh looks.
                <br />
                Local finds.
              </h2>
              <p>Fashion for every you.</p>
              <button onClick={onAction}>Shop the Look →</button>
            </div>
          </motion.div>
        ) : index === 1 ? (
          <motion.div
            key="two"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 1 }}
            transition={{ duration: 0.28 }}
            className="absolute inset-0 bg-gradient-to-r from-[#f3eadf] to-[#e3d0bc] flex overflow-hidden"
          >
            <div className="relative z-10 flex flex-col justify-center pl-5 w-[58%]">
              <span className="text-[#946646] uppercase text-[9px] font-extrabold tracking-[.18em] mb-1.5">
                The edit • 02
              </span>
              <h3 className="text-[24px] leading-[1.05] font-black tracking-tight text-[#4b2f21]">
                Your weekend,
                <br />
                styled.
              </h3>
              <p className="text-[11px] text-[#785d4d] mt-1.5 mb-3">
                Find your next favorite look.
              </p>
              <button
                onClick={onAction}
                className="flex items-center gap-1.5 bg-[#563729] text-white text-[11px] font-bold w-fit px-3.5 py-2 rounded-full"
              >
                Explore dresses <ArrowRight size={13} />
              </button>
            </div>
            <img
              className="absolute right-[-17px] top-0 w-[51%] h-full object-cover rounded-l-[70px]"
              src={`${ASSET}clean-dress.webp`}
              alt="Elegant green dress"
            />
          </motion.div>
        ) : (
          <motion.div
            key="three"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 1 }}
            transition={{ duration: 0.28 }}
            className="absolute inset-0 bg-gradient-to-br from-[#e3f1ed] to-[#c0ded0] overflow-hidden"
          >
            <div className="relative z-10 flex flex-col justify-center pl-5 w-[62%]">
              <span className="uppercase text-brand-700 text-[9px] font-extrabold tracking-[.2em] mb-1.5">
                Accessories edit • 03
              </span>
              <h3 className="text-[24px] leading-[1.05] font-black tracking-tight text-brand-900">
                The finishing
                <br />
                touch.
              </h3>
              <p className="text-[11px] text-[#40725c] mt-1.5 mb-3">
                Little details. Big impact.
              </p>
              <button
                onClick={onAction}
                className="flex items-center gap-1.5 bg-brand-700 text-white text-[11px] font-bold w-fit px-3.5 py-2 rounded-full"
              >
                Shop bags <ArrowRight size={13} />
              </button>
            </div>
            <img
              className="absolute w-[49%] right-[-11px] h-[78%] top-[12%] rounded-[24px] object-cover shadow-md"
              src={`${ASSET}clean-bag.webp`}
              alt="Black structured handbag"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function HomeScreen({
  city,
  onLocation,
  onSearch,
  onScan,
  onNotifications,
  onAccount,
  onOpen,
  onAdd,
  onFavorite,
  favorites,
  onCategory,
  onGo,
  cartCount,
  notificationCount=0,
  onLook,
  initialCategory,
}) {
  const { products } = useCatalog();
  const [hero, setHero] = useState(0);
  const category = initialCategory || "All";
  const [filters, setFilters] = useScreenState("home-filters", {
    ...emptyFilters,
  });
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = setInterval(() => setHero((i) => (i + 1) % 3), 6000);
    return () => clearInterval(interval);
  }, []);
  const displayProducts = filterCatalog(products, { ...filters, category });
  return (
    <div className="h-full flex flex-col min-h-0 bg-white">
      <header className="px-4 pt-[4px] bg-white shrink-0">
        <div className="flex items-center justify-between h-[52px]">
          <button
            onClick={() => {
              setHero(0);
              onCategory("All");
            }}
            aria-label="ShopSure home"
            className="w-[135px] h-[50px] flex items-center"
          >
            <BrandLogo
              className="w-full object-contain object-left mix-blend-multiply"
              lightSrc={`${ASSET}logo-header.webp`}
            />
          </button>
          <div className="flex items-center gap-1">
            <CurrencySwitch />
            <TopButton
              label="Notifications"
              onClick={onNotifications}
              icon={Bell}
              badge={notificationCount}
            />
            <motion.button
              {...tap}
              onClick={onAccount}
              aria-label="Open profile"
              className="w-9 h-9 rounded-full overflow-hidden bg-[#e2e7dc] border-2 border-white shadow-sm"
            >
              <img
                src={`${ASSET}avatar.webp`}
                alt="Account"
                className="w-full h-full object-cover"
              />
            </motion.button>
          </div>
        </div>
        <motion.button
          {...tap}
          onClick={onLocation}
          className="w-full flex gap-2.5 items-center h-[36px] rounded-[12px] bg-[#f2f5f7] px-3 text-left mt-[3px]"
        >
          <MapPin size={16} fill="#007a41" color="#007a41" />
          <span className="text-[12px] font-medium text-ink flex-1 truncate">
            Delivering to {city}, Zimbabwe
          </span>
          <ChevronDown size={16} className="text-[#6c7476]" />
        </motion.button>
        <div className="flex gap-2 mt-[10px]">
          <button
            onClick={onSearch}
            className="flex-1 min-w-0 h-11 rounded-[15px] bg-[#f2f3f6] flex items-center px-3 gap-3 text-left text-[#53675b]"
            aria-label="Search products"
          >
            <Search size={21} />
            <span className="text-[12px] truncate">
              Search products
            </span>
          </button>
          <button
            onClick={onScan}
            className="w-11 h-11 grid place-items-center bg-brand-50 rounded-xl text-brand-700"
            aria-label="Try visual search"
          >
            <ScanLine size={21} />
          </button>
        </div>
      </header>
      <CurrencyNotice />
      <div className="scroll-area flex-1 overflow-y-auto px-4 pb-[100px] pt-[10px]">
        <FeatureBanner
          index={hero}
          onAction={() =>
            hero === 0 ? onLook() : onCategory(hero === 1 ? "Women" : "Bags")
          }
        />
        <div
          className="flex items-center justify-center gap-[7px] py-[7px]"
          aria-label="Promotion slides"
        >
          {[0, 1, 2].map((i) => (
            <button
              key={i}
              onClick={() => setHero(i)}
              aria-label={`Show promotion ${i + 1}`}
              className={`transition-all duration-300 min-h-[24px] rounded-full promo-dot ${hero === i ? "w-[24px] text-brand-700" : "w-[24px] text-[#9aa99c]"}`}
            />
          ))}
        </div>
        <div className="flex overflow-x-auto no-scrollbar gap-3 mt-[2px] mb-[20px]">
          {categories.map((c) => (
            <motion.button
              whileTap={{ scale: 0.96 }}
              key={c.id}
              aria-pressed={category === c.id}
              onClick={() => onCategory(category === c.id ? "All" : c.id)}
              className="category-choice min-w-[52px] flex flex-col items-center gap-[5px]"
            >
              <span
                className={`h-[46px] w-[48px] sm:w-[53px] sm:h-[48px] rounded-[11px] grid place-items-center transition-colors duration-200 ${category === c.id ? "border border-brand-600 bg-[#e1f5e8] text-brand-700" : "bg-[#f5f6f8] border border-transparent text-ink"}`}
              >
                <CategoryIcon name={c.icon} size={23} />
              </span>
              <span
                className={`text-[10px] tracking-[-.045em] ${category === c.id ? "text-brand-700 font-bold" : "text-ink font-medium"}`}
              >
                {c.label}
              </span>
            </motion.button>
          ))}
        </div>
        <div className="flex items-center justify-between mb-[11px]">
          <div className="flex items-center gap-1">
            <h2 className="text-[18px] font-extrabold tracking-[-.045em] leading-tight">
              {category === "All" ? "Trending right now" : `${category} picks`}
            </h2>
          </div>
          <button
            onClick={() => onGo("trends")}
            className="flex items-center gap-0.5 text-brand-700 font-semibold text-[12px]"
          >
            See More <ChevronRight size={16} />
          </button>
        </div>
        <CatalogFilters
          items={products}
          filters={filters}
          onChange={setFilters}
          count={displayProducts.length}
          category={category}
        />
        {displayProducts.length ? (
          <div className="grid grid-cols-2 gap-[9px] pb-5">
            {displayProducts.map((p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                index={i}
                favorite={favorites.includes(p.id)}
                onFavorite={onFavorite}
                onOpen={onOpen}
                onAdd={onAdd}
              />
            ))}
          </div>
        ) : (
          <div className="text-center rounded-2xl bg-brand-50 px-5 py-12 text-brand-800">
            <p className="font-bold text-sm">No styles match these filters.</p>
            <p className="text-xs mt-1">
              Browse the latest arrivals meanwhile.
            </p>
            <button
              className="mt-3 bg-brand-700 text-white rounded-full px-4 py-2 text-xs font-semibold"
              onClick={() => {
                setFilters({ ...emptyFilters });
                onCategory("All");
              }}
            >
              Browse all
            </button>
          </div>
        )}
        <div className="discovery-links">
          <button onClick={() => onGo("trends", { newOnly: true })}>
            New arrivals
          </button>
          <button onClick={onLook}>Shop the Emerald Edit →</button>
        </div>
      </div>
    </div>
  );
}
