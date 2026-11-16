import { createContext, useContext } from "react";
export const CollectContext = createContext(null);
export const useCollect = () => useContext(CollectContext);
