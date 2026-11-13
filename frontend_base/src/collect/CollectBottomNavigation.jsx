import React from "react";
import { motion } from "framer-motion";
import { ScanLine, Package, History, UserRound } from "lucide-react";
const tabs = [
  ["Scan", ScanLine],
  ["Parcels", Package],
  ["History", History],
  ["Profile", UserRound],
];
export default function CollectBottomNavigation({
  activeTab,
  disabled,
  onNavigate,
}) {
  return (
    <nav className="cl-bottom-nav" aria-label="Collect navigation">
      {tabs.map(([tab, Icon]) => (
        <button
          key={tab}
          aria-current={activeTab === tab ? "page" : undefined}
          disabled={disabled}
          onClick={() => onNavigate(tab)}
        >
          <span className="cl-nav-icon">
            {activeTab === tab && (
              <motion.span
                className="cl-nav-active"
                layoutId="collect-active-tab"
                transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              />
            )}
            <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span>{tab}</span>
        </button>
      ))}
    </nav>
  );
}
