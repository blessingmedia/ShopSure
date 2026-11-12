import { CurrencyProvider } from "./components/Currency";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { CatalogProvider } from "./studio/CatalogProvider";
import ErrorBoundary from "./components/ErrorBoundary";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <CurrencyProvider>
        <CatalogProvider><App /></CatalogProvider>
      </CurrencyProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
