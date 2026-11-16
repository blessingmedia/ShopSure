# ShopSure branding and rail header update - 16 November 2026

The Operations and Control logo links and collapse/expand triggers now share a single header row. Their collapsed rails use the supplied Green Cart Icon, retaining a separate reachable trigger. A 96px collapsed rail accommodates both controls without stacking or overlap. Mobile drawers retain full logos and their existing close controls.

BrandLogo resolves the glossy supplied PNG against the shared resolved theme, including System mode. It is used by Customer home/browse/product/auth/splash, Studio loading and workspace headers, Courier, Collect, Operations and Control (including access-entry screens). Existing light-mode assets and image dimensions remain in place. Dark images keep their own colors without multiply blending or a CSS white plate. The supplied icon's original image content is preserved.

The global HTML entry now references the supplied ICO, both PNG favicon sizes, Apple touch icon and web manifest. Manifest name and icon URLs were corrected to ShopSure and /assets/favicon; every workspace route inherits these links.

## Verification

- Production build passed, with the existing bundle-size/compiler-directive warnings.
- All 113 unit tests passed.
- Three distinct focused browser scenarios passed across the final runs: dashboard rail/theme/mobile layouts; customer/auth logo plus favicon responses; Studio/Courier/Collect image loading.
- Four sidebar axe checks passed: Operations/Control in both themes. At 1024x480 both rail headers stay aligned and the footer stays within the viewport.
- Actual image decoding is awaited before screenshots, avoiding stale image content while the source changes.
- DevTools verified branded icon/manifest links, loaded customer image and no horizontal page overflow.
- Screenshots and local ReUI C1-C4 output are in verification/branding. Added branding code has no new motion, raw state palette, tables, native selects or overlays. Whole-file scans retain legacy shopping/splash animations and real clocks, listed with exact file/line in reui-checks.txt; this branding task preserves existing workflow behavior. No new components/dependencies were installed. Existing ReUI controls retain their primitive dimensions/motion. The installed local checklist was reviewed; live ReUI MCP tools remain unavailable, and no lint/typecheck scripts are configured.

The original supplied PNGs and favicon assets are committed with the code. The GitHub checkpoint skill is applied, with a feature-branch checkpoint pushed before final handoff.
