const configService = require("../service/configService");

exports.getConfig = (req, res) => {
  try {
    res.json(configService.getConfig());
  } catch (err) {
    res.status(500).json({ error: `Yapılandırma okunamadı: ${err.message}` });
  }
};

exports.saveConfig = (req, res) => {
  if (!req.headers.authorization) {
    return res.status(401).json({ error: "Yapılandırmayı değiştirmek için oturum açmalısınız." });
  }
  const { login, environmentLinks } = req.body || {};
  if (!login || !Array.isArray(login.environments) || !environmentLinks || typeof environmentLinks !== "object") {
    return res.status(400).json({ error: "Geçersiz yapılandırma verisi." });
  }
  try {
    res.json(configService.saveConfig({ login, environmentLinks }));
  } catch (err) {
    res.status(500).json({ error: `Yapılandırma kaydedilemedi: ${err.message}` });
  }
};

exports.saveLoginConfig = (req, res) => {
  const { login, general } = req.body || {};
  if (!login || !Array.isArray(login.environments) || !login.defaultEnvironment) {
    return res.status(400).json({ error: "Geçersiz giriş yapılandırması." });
  }
  try {
    const config = configService.getConfig();
    config.login = login;
    if (general?.apiUrl) config.general = general;
    res.json(configService.saveConfig(config));
  } catch (err) {
    res.status(500).json({ error: `Giriş yapılandırması kaydedilemedi: ${err.message}` });
  }
};
