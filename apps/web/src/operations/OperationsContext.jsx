import { createContext, useContext } from "react";
export const OperationsContext = createContext(null);
export const useOperations = () => useContext(OperationsContext);
