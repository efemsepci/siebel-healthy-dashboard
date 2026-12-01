export const getConfig = async () => {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Yapılandırma alınamadı");
  return response.json();
};

export const saveConfig = async (config, token) => {
  const response = await fetch("/api/config", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(config),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Yapılandırma kaydedilemedi");
  return data;
};

export const saveLoginConfig = async (login, general) => {
  const response = await fetch("/api/login-config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login, general }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Giriş yapılandırması kaydedilemedi");
  return data;
};
