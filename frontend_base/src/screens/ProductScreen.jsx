import BrandLogo from "../components/BrandLogo";
import { mediaUrl } from "../studio/domain";
import { CurrencyNotice } from "../components/Currency";
import ProductImage from "../components/ProductImage";
import { Sheet } from "../components/UI";
import { useMoney } from "../components/Currency";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Share2,
  Heart,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Star,
  Store,
  Ruler,
  MapPin,
  Truck,
  Gift,
  Minus,
  Plus,
  Check,
} from "lucide-react";
import { ASSET } from "../data/catalog";
import { tap, TopButton } from "../components/UI";

export default function ProductScreen({
  product,
  city,
  onBack,
  onFavorite,
  favorite,
  onCart,
  onShare,
  onLocation,
  onSizeGuide,
  onAdd,
  cartCount,
  previewOnly = false,
}) {
  const { money, cents } = useMoney();
  const [gallery, setGallery] = useState(0);
  const [fullImage, setFullImage] = useState(false),
    [zoomed, setZoomed] = useState(false),
    [imageError, setImageError] = useState(false);
  const [color, setColor] = useState(
    product.colors.length === 1 ? product.colors[0].name : "",
  );
  const [size, setSize] = useState(
    product.sizes[0] === "One Size" ? "One Size" : "",
  );
  const [qty, setQty] = useState(1);
  useEffect(() => {
    setGallery(0);
    setColor(product.colors.length === 1 ? product.colors[0].name : "");
    setSize(product.sizes[0] === "One Size" ? "One Size" : "");
    setQty(1);
  }, [product.id]);
  const photos = product.colorImages?.[color] ||
    product.gallery || [product.image];
  const currentPhoto = photos[gallery] || photos[0];
  const selectedVariant = product.variants.find(
    (v) => v.color === color && v.size === size,
  );
  useEffect(() => {
    setImageError(false);
    photos.forEach((src) => {
      const image = new Image();
      image.src = mediaUrl(src);
    });
  }, [product.id, color]);
  const discount =
    product.originalCents > product.priceCents
      ? Math.round((1 - product.price / product.original) * 100)
      : null;
  const changePhoto = (step) =>
    setGallery((g) => (g + step + photos.length) % photos.length);
  return (
    <div className="h-full flex flex-col bg-white min-h-0">
      <header className="flex items-center justify-between px-[10px] h-[53px] shrink-0 bg-white z-10 border-b border-[#fafafa]">
        <TopButton icon={ArrowLeft} onClick={onBack} label="Go back" />
        <BrandLogo
          lightSrc={`${ASSET}logo-header.webp`}
          className="w-[137px] h-[43px] object-contain mix-blend-multiply mr-auto ml-[-5px]"
        />
        {!previewOnly && (
          <>
            <TopButton
              icon={Share2}
              onClick={() => onShare(product)}
              label="Share product"
            />
            <TopButton
              icon={Heart}
              onClick={() => onFavorite(product.id)}
              label="Save to wishlist"
              className={favorite ? "text-[#e33760]" : ""}
            />
            <div id="product-cart-target">
              <TopButton
                icon={ShoppingCart}
                onClick={onCart}
                label="Open cart"
                badge={cartCount}
              />
            </div>
          </>
        )}
      </header>
      <CurrencyNotice />
      <div className="scroll-area flex-1 overflow-y-auto px-4 pb-[113px]">
        <div className="relative w-full h-[244px] sm:h-[258px] bg-[#ebe7df] rounded-[16px] overflow-hidden mt-[9px]">
          <>
            <motion.img
              key={currentPhoto}
              initial={false}
              animate={{ opacity: 1, scale: 1 }}

              transition={{ duration: 0.28 }}
              id="product-detail-photo"
              drag={photos.length > 1 ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.24}
              onDragEnd={(_, info) => {
                if (info.offset.x < -48 || info.velocity.x < -450)
                  changePhoto(1);
                else if (info.offset.x > 48 || info.velocity.x > 450)
                  changePhoto(-1);
              }}
              className="absolute inset-0 w-full h-full object-contain cursor-grab active:cursor-grabbing touch-pan-y"
              src={mediaUrl(currentPhoto)}
              alt={`${product.name}, photo ${gallery + 1}`}
              onError={() => setImageError(true)}
              onLoad={() => setImageError(false)}
              draggable="false"
            />
          </>
          {imageError && (
            <div className="absolute inset-0 image-fallback">
              Product image unavailable. Try another photo.
            </div>
          )}
          <button
            className="image-expand"
            onClick={() => {
              setZoomed(false);
              setFullImage(true);
            }}
          >
            View full image
          </button>
          {discount && (
            <span className="absolute top-[10px] left-[10px] rounded-full bg-brand-700 text-white text-xs font-extrabold py-1 px-2.5">
              -{discount}%
            </span>
          )}
          <span className="absolute top-[11px] right-[9px] rounded-full bg-[#414141]/70 text-white text-[11px] py-1 px-2.5">
            {gallery + 1} / {photos.length}
          </span>
          {photos.length > 1 && (
            <>
              <motion.button
                {...tap}
                onClick={() => changePhoto(-1)}
                className="absolute left-[9px] top-1/2 -translate-y-1/2 h-9 w-9 bg-white rounded-full grid place-items-center shadow-sm"
                aria-label="Previous image"
              >
                <ChevronLeft size={22} />
              </motion.button>
              <motion.button
                {...tap}
                onClick={() => changePhoto(1)}
                className="absolute right-[9px] top-1/2 -translate-y-1/2 h-9 w-9 bg-white rounded-full grid place-items-center shadow-sm"
                aria-label="Next image"
              >
                <ChevronRight size={22} />
              </motion.button>
            </>
          )}
        </div>
        <div className="flex gap-[7px] mt-[9px] overflow-x-auto no-scrollbar pb-1">
          {photos.map((p, i) => (
            <motion.button
              {...tap}
              key={i}
              onClick={() => setGallery(i)}
              aria-label={`View product photo ${i + 1}`}
              className={`w-[66px] h-[64px] shrink-0 overflow-hidden rounded-[9px] border-[1.5px] ${gallery === i ? "border-brand-600" : "border-[#f1f1f1]"} bg-mist p-[1px]`}
            >
              <img
                className="w-full h-full object-cover rounded-[7px]"
                src={mediaUrl(p)}
                alt=""
              />
            </motion.button>
          ))}
        </div>
        <div className="mt-[10px]">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-[21px] font-black tracking-[-.05em] leading-tight">
              {product.name}
            </h1>
            {product.ratingSource === "verified" && product.rating && (
              <span className="flex items-center shrink-0 gap-1 text-[13px]">
                <Star size={17} fill="#ffb900" color="#ffb900" />
                <strong>{product.rating}</strong>
                <span className="text-subtle text-[10px]">
                  ({product.reviews} demo reviews)
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold">
              <Store size={16} />
              {product.seller}
              <ChevronRight size={14} />
            </span>
            <span className="text-subtle text-[10px]">
              {`Style ${product.id}`}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-2.5">
            <span className="font-black text-[26px] text-brand-700 tracking-tight">
              {money(product.price)}
            </span>
            {product.original && (
              <span className="line-through text-[16px] text-[#a8acb2]">
                {money(product.original)}
              </span>
            )}
            {discount && (
              <span className="bg-[#e3f8e9] text-brand-800 rounded-full px-3 py-1 text-[11px] font-bold">
                {discount}% OFF
              </span>
            )}
          </div>
          <p className="text-[11.5px] leading-[17px] text-[#626b76] mt-1.5">
            {product.description}
          </p>
        </div>
        <section className="mt-[13px] rounded-[14px] bg-white border border-[#edf0ee] shadow-card p-3">
          <div className="flex justify-between mb-3">
            <h2 className="text-[13px] font-extrabold">Color</h2>
            <span className="text-[11px] text-[#747b80]">{color}</span>
          </div>
          <div className="flex gap-[7px] flex-wrap">
            {product.colors.map((c) => (
              <motion.button
                {...tap}
                key={c.name}
                disabled={
                  !!size &&
                  !product.variants.some(
                    (v) => v.color === c.name && v.size === size && v.stock > 0,
                  )
                }
                onClick={() => {
                  setColor(c.name);
                  setGallery(0);
                }}
                className={`relative flex flex-col items-center justify-center w-[80px] h-[70px] rounded-[10px] border-[1.5px] ${color === c.name ? "border-brand-600 bg-brand-50" : "border-[#edeef0] bg-white"}`}
                aria-label={`Choose ${c.name}`}
                aria-pressed={color === c.name}
              >
                <span
                  className="h-[29px] w-[29px] rounded-full border border-black/5 shadow-inner"
                  style={{ backgroundColor: c.hex }}
                ></span>
                <span className="mt-1 text-[10px] font-medium">{c.name}</span>
                {color === c.name && (
                  <span className="absolute right-[3px] top-[3px] rounded-full bg-brand-600 text-white grid place-items-center w-[16px] h-[16px]">
                    <Check size={12} />
                  </span>
                )}
              </motion.button>
            ))}
          </div>
        </section>
        <section className="mt-[9px] rounded-[14px] bg-white border border-[#edf0ee] shadow-card p-3">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-[13px] font-extrabold">Size — required</h2>
            <button
              onClick={onSizeGuide}
              className="text-[11px] font-semibold text-brand-600 flex items-center gap-1"
            >
              <Ruler size={15} />
              Size Guide
            </button>
          </div>
          <div
            className="grid gap-[7px]"
            style={{
              gridTemplateColumns: `repeat(${Math.min(product.sizes.length, 5)},minmax(0,1fr))`,
            }}
          >
            {product.sizes.map((s) => (
              <motion.button
                {...tap}
                key={s}
                disabled={
                  !product.variants.some(
                    (v) =>
                      v.size === s &&
                      (!color || v.color === color) &&
                      v.stock > 0,
                  )
                }
                onClick={() => setSize(s)}
                className={`h-[44px] rounded-[9px] text-[12px] font-semibold border-[1.5px] ${size === s ? "border-brand-600 bg-brand-50 text-brand-900" : "border-[#eceeef] text-[#343942]"}`}
                aria-pressed={size === s}
              >
                {s}
              </motion.button>
            ))}
          </div>
        </section>
        <p className="selected-stock" role="status">
          {selectedVariant
            ? `${selectedVariant.stock} available · SKU ${selectedVariant.sku}`
            : "Select your size and color to check stock."}
        </p>
        <section className="panel guide">
          <h2>Material, care & fit</h2>
          <p>{product.material}</p>
          <p>{product.care}</p>
          <p>{product.fit}</p>
          {product.measurements && (
            <p>
              <strong>One Size:</strong> {product.measurements}
            </p>
          )}
          {product.ratingSource === "verified" && product.rating && (
            <>
              <h2>Demo review</h2>
              <p>
                “An easy piece to style.” — Fictional demo shopper. Reviews and
                sold counts are illustrative, not verified purchases.
              </p>
            </>
          )}
        </section>
        <section className="mt-[9px] rounded-[14px] bg-white border border-[#edf0ee] shadow-card p-3">
          <button
            onClick={onLocation}
            className="flex items-center gap-2 w-full"
          >
            <MapPin size={18} fill="#008f55" color="#008f55" />
            <span className="font-semibold text-[11px] flex-1 text-left">
              Delivering to {city}, Zimbabwe
            </span>
            <span className="text-brand-600 text-[11px] font-bold">
              Change ›
            </span>
          </button>
          <div className="h-px bg-[#f1f3f1] my-2.5" />
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-brand-800" />
            <div className="flex-1">
              <p className="text-[11px] font-bold">Corridor delivery · demo</p>
              <p className="text-subtle text-[10px]">
                Distance quotation at checkout
              </p>
            </div>
            <span className="text-[11px] font-bold">USD 0.029/km</span>
            <ChevronRight size={15} />
          </div>
          <div className="flex items-center gap-2 bg-[#e9f8eb] rounded-[8px] mt-2 p-2 text-brand-800">
            <Gift size={17} />
            <span className="text-[11px] font-semibold flex-1">
              Shipping calculated per dispatch group
            </span>
            <ChevronRight size={14} />
          </div>
        </section>
      </div>
      <footer className="absolute bottom-[13px] left-0 right-0 h-[73px] px-4 flex items-center gap-3 bg-white border-t border-[#ecf0ec] z-20 rounded-t-[17px] shadow-[0_-7px_20px_rgba(30,70,40,.06)]">
        {previewOnly ? (
          <p className="text-sm text-subtle">
            Product preview only. Purchases are available for approved listings
            in Shopping.
          </p>
        ) : (
          <>
            <div className="flex flex-col shrink-0 gap-1">
              <span className="text-[10px] font-semibold">Quantity</span>
              <div className="flex items-center gap-2 bg-[#f6f7f8] rounded-[10px] h-[34px] px-1.5">
                <motion.button
                  {...tap}
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-[25px] h-[25px] rounded-[7px] bg-white grid place-items-center"
                >
                  <Minus size={14} />
                </motion.button>
                <span className="min-w-[13px] text-center text-[12px] font-bold">
                  {qty}
                </span>
                <motion.button
                  {...tap}
                  aria-label="Increase quantity"
                  disabled={!!selectedVariant && qty >= selectedVariant.stock}
                  onClick={() =>
                    setQty((q) => Math.min(selectedVariant?.stock || 20, q + 1))
                  }
                  className="w-[25px] h-[25px] rounded-[7px] bg-white grid place-items-center"
                >
                  <Plus size={14} />
                </motion.button>
              </div>
            </div>
            <motion.button
              {...tap}
              onClick={(e) => onAdd(product, e, { qty, color, size })}
              className="flex-1 h-[48px] rounded-[13px] text-white bg-gradient-to-r from-brand-700 to-[#14aa4e] shadow-[0_7px_16px_rgba(0,112,60,.18)] font-extrabold text-[12px] flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShoppingCart size={20} />
              Add to Cart — {money(product.price * qty)}
            </motion.button>
          </>
        )}
      </footer>
      <Sheet
        open={fullImage}
        onClose={() => setFullImage(false)}
        title={`${product.name} — full image`}
      >
        <button className="secondary" onClick={() => setZoomed(!zoomed)}>
          {zoomed ? "Zoom out" : "Zoom in"}
        </button>
        <div
          className="full-image-scroll"
          tabIndex={0}
          aria-label="Scrollable full product image"
        >
          <ProductImage
            src={mediaUrl(currentPhoto)}
            alt={product.name}
            style={{
              width: zoomed ? "200%" : "100%",
              maxWidth: "none",
              height: "auto",
            }}
            loading="eager"
          />
        </div>
      </Sheet>
    </div>
  );
}
