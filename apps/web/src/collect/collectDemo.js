// Explicit opt-in, local development only. Never enabled by ordinary staff login.
export const collectDemoEnabled = () => import.meta.env.DEV && new URLSearchParams(window.location.search).get('collectDemo') === '1';
