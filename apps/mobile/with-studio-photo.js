const { withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

module.exports = (config) =>
  withAndroidManifest(config, (config) => {
    const { manifest } = config.modResults;
    manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    const key = "com.google.mlkit.vision.DEPENDENCIES";
    const metadata = (app["meta-data"] ??= []);
    const entry = metadata.find((item) => item.$["android:name"] === key);
    const attrs = entry?.$ ?? { "android:name": key };
    const deps = new Set(["barcode_ui", "subject_segment"]);
    for (const dep of (attrs["android:value"] || "").split(",")) {
      if (dep.trim()) deps.add(dep.trim());
    }
    attrs["android:value"] = [...deps].join(",");
    attrs["tools:replace"] = "android:value";
    if (!entry) metadata.push({ $: attrs });
    return config;
  });
