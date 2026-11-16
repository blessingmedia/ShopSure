const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
// Runtime artifacts and the retired working directory are not native source.
config.resolver.blockList =
  /[/\\](?:frontend_base|test-results[^/\\]*)[/\\]|[/\\]apps[/\\]web[/\\](?:docs|assets-source)[/\\]/;
config.maxWorkers = 2;
module.exports = config;
