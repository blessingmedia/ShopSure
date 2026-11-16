// Existing Account motion is retained; this edit only moves fixture access into development tools.
import React from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronRight,
  Heart,
  Package,
  MapPin,
  Bell,
  UserRound,
  ShieldCheck,
  LogOut,
  HelpCircle,
  ShoppingBag,
} from "lucide-react";
import { ASSET } from "../data/catalog";
import { tap } from "../components/UI";

export default function AccountScreen({
  user,
  city,
  favoriteCount,
  cartCount,
  onLogin,
  onGo,
  onLocation,
  onNotifications,
  onLogout,
  onToast,
  onPartner,
  onStudio,
  onApply,
  onOrders,
  onSupport,
}) {
  const links = [
    ...(!onStudio
      ? [{ icon: ShieldCheck, label: "Apply as a retailer", onClick: onApply }]
      : []),
    ...(onStudio
      ? [{ icon: ShieldCheck, label: "My Studio", onClick: onStudio }]
      : []),
    { icon: Package, label: "My orders & collection QR", onClick: onOrders },
    ...(import.meta.env.DEV ? [{ icon: ShieldCheck, label: "Developer tools", onClick: onPartner }] : []),
    {
      icon: Heart,
      label: "My wishlist",
      value: favoriteCount ? `${favoriteCount} items` : undefined,
      onClick: () => onGo("wishlist"),
    },
    {
      icon: ShoppingBag,
      label: "My bag",
      value: cartCount ? `${cartCount} items` : undefined,
      onClick: () => onGo("cart"),
    },
    {
      icon: MapPin,
      label: "Delivery location",
      value: city,
      onClick: onLocation,
    },
    { icon: Bell, label: "Notifications", onClick: onNotifications },
    { icon: HelpCircle, label: "Help & support", onClick: onSupport },
  ];
  return (
    <div className="h-full flex flex-col bg-[#fafcfb] min-h-0">
      <header className="px-5 pt-5 pb-4 bg-white flex justify-between items-center">
        <div>
          <p className="uppercase text-[9px] font-extrabold tracking-[.2em] text-brand-700">
            Your space
          </p>
          <h1 className="font-black text-[25px] tracking-tight mt-0.5">
            My Account
          </h1>
        </div>
        <div className="rounded-full w-11 h-11 bg-brand-50 flex items-center justify-center">
          <UserRound className="text-brand-700" size={25} />
        </div>
      </header>
      <div className="scroll-area flex-1 overflow-y-auto pb-[111px]">
        <div className="mx-4 mt-4 mb-4 rounded-[21px] bg-brand-700 p-5 text-white relative overflow-hidden">
          <div className="relative flex items-center gap-3">
            <div className="rounded-full w-[57px] h-[57px] bg-white/20 flex items-center justify-center overflow-hidden">
              <img
                src={`${ASSET}avatar.webp`}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1">
              <p className="text-[18px] font-black leading-tight">
                {user ? user.name : "Hello, style lover!"}
              </p>
              <p className="text-[11px] text-white/75 mt-1">
                {user
                  ? user.role === "retailer"
                    ? "Retailer & customer demo profile"
                    : "Customer demo profile"
                  : "Your ShopSure journey starts here."}
              </p>
            </div>
          </div>
          {!user && (
            <motion.button
              {...tap}
              onClick={onLogin}
              className="relative mt-5 bg-white rounded-full h-10 px-5 text-brand-700 text-xs font-black flex items-center gap-2"
            >
              Log in / Sign up <ArrowRight size={17} />
            </motion.button>
          )}
          {user && (
            <div className="flex items-center gap-1.5 mt-4 text-white/75 text-[11px]">
              <ShieldCheck size={15} /> Demo profile — no online account created
            </div>
          )}
        </div>
        <div className="mx-4 border border-[#edf0ef] bg-white rounded-[17px] overflow-hidden shadow-card">
          {links.map(({ icon: Icon, label, value, onClick }, i) => (
            <button
              key={label}
              onClick={onClick}
              className={`w-full flex items-center gap-3 px-4 h-[55px] text-left ${i ? "border-t border-[#f3f4f4]" : ""}`}
            >
              <span className="w-9 h-9 rounded-[10px] bg-brand-50 text-brand-700 grid place-items-center">
                <Icon size={19} />
              </span>
              <span className="font-semibold flex-1 text-[12px]">{label}</span>
              {value && (
                <span className="text-[10px] text-subtle">{value}</span>
              )}
              <ChevronRight size={17} className="text-[#8a9690]" />
            </button>
          ))}
        </div>
        {user && (
          <button
            onClick={onLogout}
            className="flex gap-2 items-center justify-center w-full text-[#b34146] mt-6 font-semibold text-xs"
          >
            <LogOut size={17} />
            Log out
          </button>
        )}
        <p className="text-center text-[#607267] text-[10px] mt-6">
          ShopSure • Interactive prototype v1.0
        </p>
      </div>
    </div>
  );
}
