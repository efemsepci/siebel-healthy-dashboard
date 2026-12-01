export const getNamespaces = async (token) => {
  const response = await fetch(`/api/namespaces`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Namespace listesi alınamadı");
  }

  return response.json();
};

export const getPods = async (namespace, token) => {
  const response = await fetch(`/api/pods?namespace=${namespace}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Pod listesi alınamadı");
  }

  return response.json();
};

export const getPodLogs = async (namespace, podName, token) => {
  const query = new URLSearchParams({ namespace, podName });
  const response = await fetch(`/api/pods/logs?${query}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Pod logları alınamadı");
  return data.logs;
};

export const getNamespaceMetrics = async (namespace, token) => {
  const response = await fetch(`/api/pods/metrics?namespace=${namespace}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Namespace metrikleri alınamadı");
  }

  return response.json();
};

export const getNodeHealth = async (namespace, token) => {
  const response = await fetch(`/api/nodes?namespace=${encodeURIComponent(namespace)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("Node bilgileri alınamadı");
  return response.json();
};

export const getOpenShiftEvents = async (namespace, token) => {
  const response = await fetch(`/api/events?namespace=${encodeURIComponent(namespace)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("OpenShift olayları alınamadı");
  return response.json();
};
