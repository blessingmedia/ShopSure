const releaseOrigins = {
  VITE_API_BASE_URL: "https://api.shopsure.co.zw",
  VITE_STAFF_OPERATOR_ORIGIN: "https://operations.shopsure.co.zw",
  VITE_STAFF_CONTROL_ORIGIN: "https://control.shopsure.co.zw",
};

export function validateStaffReleaseEnvironment(env) {
  if (!["operator", "control"].includes(env.VITE_SHOPSURE_WORKSPACE)) {
    throw new Error("Staff release requires VITE_SHOPSURE_WORKSPACE=operator or control");
  }

  for (const [name, origin] of Object.entries(releaseOrigins)) {
    if (env[name] !== origin) {
      throw new Error(`Staff release requires ${name}=${origin}`);
    }
  }

  const siteKey = env.VITE_TURNSTILE_SITE_KEY?.trim();
  if (!siteKey || /^[123]x0{20}[A-Z]{2}$/.test(siteKey)) {
    throw new Error("Staff release requires a production VITE_TURNSTILE_SITE_KEY");
  }
}
