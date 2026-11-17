import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { pageForPath } from "./site";

const page = pageForPath(window.location.pathname);
const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <App page={page} />
  </React.StrictMode>
);
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
