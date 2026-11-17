import { renderToString } from "react-dom/server";
import App from "./App";
import { metadata, site, type Page } from "./site";

export { site, metadata };
export function render(page: Page) {
  return renderToString(<App page={page} />);
}
