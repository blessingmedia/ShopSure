import React from 'react';
import { Home, Grid2X2, Flame, ShoppingCart, UserRound } from 'lucide-react';
import { motion } from 'framer-motion';

const tabs = [
  {id:'home',label:'Shop',icon:Home},
  {id:'categories',label:'Category',icon:Grid2X2},
  {id:'trends',label:'Trends',icon:Flame},
  {id:'cart',label:'Cart',icon:ShoppingCart},
  {id:'account',label:'Me',icon:UserRound},
];

export default function BottomNav({active,onGo,cartCount}) {
  return <nav className="bottom-nav absolute left-0 right-0 bottom-[13px] z-30 h-[66px] bg-white border-t border-[#eff0f0] grid grid-cols-5 px-2" aria-label="Main navigation">
    {tabs.map(({id,label,icon:Icon}) => {
      const selected = active === id;
      return <motion.button key={id} whileTap={{scale:.86}} onClick={() => onGo(id)} id={id === 'cart' ? 'cart-nav-target' : undefined} className={`relative flex flex-col gap-0.5 items-center justify-center ${selected ? 'text-brand-700' : 'text-[#626b74]'}`} aria-label={label} aria-current={selected ? 'page' : undefined}>
        <div className="relative"><Icon size={23} strokeWidth={selected?2.65:1.95} fill={selected && id==='home'?'currentColor':'none'} />
          {id==='cart' && cartCount>0 && <motion.span key={cartCount} initial={{scale:0}} animate={{scale:1}} className="absolute -top-[9px] -right-[12px] rounded-full min-w-[17px] h-[17px] bg-[#ff3f57] grid place-items-center px-1 text-[10px] text-white font-extrabold">{cartCount>9?'9+':cartCount}</motion.span>}
        </div>
        <span className="text-[10px] font-semibold">{label}</span>
        {selected && <motion.span layoutId="tab-active" className="absolute bottom-0 h-[3px] w-7 bg-brand-600 rounded-full" transition={{type:'spring',stiffness:500,damping:35}}/>}
      </motion.button>;
    })}
  </nav>;
}
