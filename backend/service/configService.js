const fs = require("fs");
const path = require("path");

const configPath = path.join(__dirname, "..", "config.json");

function getConfig() {
  return JSON.parse(fs.readFileSync(configPath, "utf8"));
}

function saveConfig(config) {
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return config;
}

module.exports = { getConfig, saveConfig };
