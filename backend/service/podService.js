const { exec } = require("../utils/execHelper");

exports.getPods = (token, namespace) => {
  return new Promise((resolve, reject) => {
    const cmd = `oc get pods -n ${namespace} --token=${token} -o json`;

    exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
      if (err) return reject(new Error("Podlar alınamadı"));

      const data = JSON.parse(stdout);

      resolve(
        data.items.map((pod) => ({
          name: pod.metadata.name,
          status: pod.status.phase || "Unknown",
          reason: getPodReason(pod),
          // A pod may contain more than one container; the dashboard needs
          // the total number of restarts across all of them.
          restarts: (pod.status.containerStatuses || []).reduce(
            (total, container) => total + (container.restartCount || 0),
            0,
          ),
        })),
      );
    });
  });
};

exports.getPodLogs = (token, namespace, podName) => {
  const safeNamespace = String(namespace).replace(/[^a-zA-Z0-9-]/g, "");
  const safePodName = String(podName).replace(/[^a-zA-Z0-9.-]/g, "");
  const safeToken = String(token || "").replace(/[^a-zA-Z0-9._~=-]/g, "");
  if (!safeNamespace || !safePodName || !safeToken) {
    return Promise.reject(new Error("Geçersiz pod, namespace veya oturum bilgisi."));
  }
  return new Promise((resolve, reject) => {
    exec(`oc logs ${safePodName} -n ${safeNamespace} --tail=50 --token=${safeToken}`, { maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr?.trim() || "Pod logları alınamadı."));
      resolve(stdout.trim() || "Bu pod için son 50 satırda log bulunamadı.");
    });
  });
};

exports.getNodeHealth = (token, namespace) => new Promise((resolve, reject) => {
  exec(`oc get nodes --token=${token} -o json`, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
    if (err) return getNamespaceNodeHealth(token, namespace).then(resolve).catch(reject);
    const nodes = JSON.parse(stdout).items || [];
    exec(`oc adm top nodes --token=${token} --no-headers`, { maxBuffer: 1024 * 1024 }, (_metricsErr, metricsOutput) => {
      const metrics = new Map((metricsOutput || "").trim().split("\n").filter(Boolean).map((line) => {
        const [name, cpu, memory] = line.trim().split(/\s+/);
        return [name, { cpu, memory }];
      }));
      resolve(nodes.map((node) => {
        const ready = (node.status.conditions || []).find((condition) => condition.type === "Ready")?.status === "True";
        const usage = metrics.get(node.metadata.name) || {};
        return { name: node.metadata.name, status: ready ? "Healthy" : "NotReady", cpu: usage.cpu || "-", memory: usage.memory || "-" };
      }));
    });
  });
});

function getNamespaceNodeHealth(token, namespace) {
  return new Promise((resolve, reject) => {
    exec(`oc get pods -n ${namespace} --token=${token} -o json`, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
      if (err) return reject(new Error("Node bilgileri alınamadı"));
      const pods = JSON.parse(stdout).items || [];
      const nodes = [...new Set(pods.map((pod) => pod.spec.nodeName).filter(Boolean))];
      exec(`oc adm top pods -n ${namespace} --token=${token} --no-headers`, { maxBuffer: 1024 * 1024 }, (_metricsErr, metricOutput) => {
        const usage = new Map((metricOutput || "").trim().split("\n").filter(Boolean).map((line) => { const [name, cpu, memory] = line.trim().split(/\s+/); return [name, { cpu, memory }]; }));
        resolve(nodes.map((name) => {
          const nodePods = pods.filter((pod) => pod.spec.nodeName === name);
          const cpu = nodePods.reduce((sum, pod) => sum + Number((usage.get(pod.metadata.name)?.cpu || "0").replace("m", "")), 0);
          const memory = nodePods.reduce((sum, pod) => sum + Number((usage.get(pod.metadata.name)?.memory || "0").replace("Mi", "")), 0);
          return { name, status: nodePods.some((pod) => pod.status.phase !== "Running") ? "Warning" : "Healthy", cpu: usage.size ? `${cpu}m` : "-", memory: usage.size ? `${memory}Mi` : "-" };
        }));
      });
    });
  });
}

exports.getOpenShiftEvents = (token, namespace) => new Promise((resolve, reject) => {
  exec(`oc get events -n ${namespace} --token=${token} --sort-by=.lastTimestamp -o json`, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
    if (err) return reject(new Error("OpenShift olayları alınamadı"));
    const events = JSON.parse(stdout).items || [];
    resolve(events.slice(-10).reverse().map((event) => ({
      time: event.eventTime || event.lastTimestamp || event.metadata.creationTimestamp,
      event: event.reason || event.type || "Olay",
      detail: event.involvedObject?.name || event.message || "-",
    })));
  });
});

function getPodReason(pod) {
  const conditions = pod.status.conditions || [];
  const failedCondition = conditions.find((condition) => condition.status === "False" && condition.reason);
  const container = (pod.status.containerStatuses || []).find((item) => item.state?.waiting || item.state?.terminated);
  const state = container?.state?.waiting || container?.state?.terminated;
  if (state) return [state.reason, state.message].filter(Boolean).join(": ");
  if (pod.status.reason || pod.status.message) return [pod.status.reason, pod.status.message].filter(Boolean).join(": ");
  if (failedCondition) return [failedCondition.reason, failedCondition.message].filter(Boolean).join(": ");
  return pod.status.phase === "Running" ? "" : "OpenShift ayrıntılı bir neden bildirmedi.";
}
exports.getPodMetrics = (token, namespace) => {
  return new Promise((resolve, reject) => {
    const cmd = `oc adm top pods -n ${namespace} --token=${token} --no-headers`;

    exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
      if (err) {
        return reject(new Error("Pod metrikleri alınamadı"));
      }

      const lines = stdout.trim().split("\n").filter(Boolean);

      const pods = lines.map((line) => {
        const parts = line.trim().split(/\s+/);

        return {
          name: parts[0],
          cpu: parts[1], // örn: 52m
          memory: parts[2], // örn: 384Mi
        };
      });

      resolve(pods);
    });
  });
};

exports.getNamespaceMetrics = (token, namespace) => {
  return new Promise((resolve, reject) => {
    const cmd = `oc adm top pods -n ${namespace} --token=${token} --no-headers`;

    exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, (err, stdout) => {
      if (err) {
        return reject(new Error("Metrikler alınamadı"));
      }

      const lines = stdout.trim().split("\n").filter(Boolean);

      let totalCpu = 0;
      let totalMemory = 0;

      lines.forEach((line) => {
        const parts = line.trim().split(/\s+/);

        const cpu = parts[1];
        const memory = parts[2];

        if (cpu.endsWith("m")) {
          totalCpu += Number(cpu.replace("m", ""));
        }

        if (memory.endsWith("Mi")) {
          totalMemory += Number(memory.replace("Mi", ""));
        }
      });

      resolve({
        cpuMillicores: totalCpu,
        memoryMi: totalMemory,
        memoryGi: (totalMemory / 1024).toFixed(2),
      });
    });
  });
};
