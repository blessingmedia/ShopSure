import BrandLogo from "../components/BrandLogo";
import React from "react";
import { motion } from "framer-motion";
import { ASSET } from "../data/catalog";

export default function SplashScreen({ onSkip }) {
  return (
    <div className="absolute inset-0 bg-white flex flex-col items-center justify-start overflow-hidden">
      <button
        className="absolute right-7 top-[41px] z-10 text-xs text-[#8f9892] font-semibold"
        onClick={onSkip}
      >
        Skip
      </button>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="absolute top-[15%] w-[80%] flex flex-col items-center"
      >
        <BrandLogo
          className="w-full max-w-[245px] object-contain "
          lightSrc={`${ASSET}logo-header.webp`}
        />
        <h1 className="text-[21px] text-brand-800 font-medium tracking-tight -mt-2">
          Style closer to home
        </h1>
        <div className="mt-4 w-[88px] h-1.5 rounded-full bg-[#dbefd9] overflow-hidden">
          <motion.div
            className="bg-brand-700 h-full rounded-full"
            initial={{ width: "5%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 2.2, ease: "easeInOut" }}
          />
        </div>
      </motion.div>
      <motion.img
        initial={{ opacity: 0, scale: 0.93, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        src={`${ASSET}splash-clean.webp`}
        alt="Fashion shopping with ShopSure"
        className="absolute top-[38%] w-[99%] h-[53%] object-contain "
      />
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.1 }}
        className="absolute bottom-[53px] text-[11px] tracking-[.18em] font-semibold uppercase text-brand-700/55"
      >
        Discover more, right here.
      </motion.p>
    </div>
  );
}
