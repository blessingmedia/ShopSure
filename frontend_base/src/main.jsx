import { CurrencyProvider } from "./components/Currency";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { CatalogProvider } from "./studio/CatalogProvider";
import ErrorBoundary from "./components/ErrorBoundary";
import "./styles.css";
import './theme/primitives.css';
import {ThemeProvider} from './theme/ThemeProvider';

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider><CurrencyProvider>
        <CatalogProvider><App /></CatalogProvider>
      </CurrencyProvider></ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
