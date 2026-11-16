import { createContext, useContext } from "react";
export const ControlContext = createContext(null);
export const useControl = () => useContext(ControlContext);
