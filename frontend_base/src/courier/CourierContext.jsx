import { createContext, useContext } from "react";
const CourierContext = createContext(null);
export const CourierProvider = CourierContext.Provider;
export const useCourier = () => useContext(CourierContext);
