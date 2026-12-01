import React, { useCallback, useEffect, useRef, useState } from "react";
import { getNamespaces, getPodLogs, getPods } from "../services/podsService";
import "../styles/pods-dashboard.css";

const ALLOWED_GROUPS = ["siebel-cgw", "siebel-sai", "siebel-ses"];
const STATUS_FILTERS = ["All", "Running", "Succeeded", "Failed"];

const PodsDashboard = ({ token, initialNamespace }) => {
  const [namespaces, setNamespaces] = useState([]);
  const [allPods, setAllPods] = useState([]);
  const [filteredPods, setFilteredPods] = useState([]);
  const [currentNS, setCurrentNS] = useState(initialNamespace || "");
  const [activeGroup, setActiveGroup] = useState("All");
  const [activeStatus, setActiveStatus] = useState("All");
  const [loading, setLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [logModal, setLogModal] = useState(null);
  const [logLoading, setLogLoading] = useState(false);
  const [reasonModal, setReasonModal] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState("60");
  const [healthAlert, setHealthAlert] = useState("");
  const previousPods = useRef(null);
  const fetchNamespaces = useCallback(async () => {
    try {
      const res = await getNamespaces(token);
      setNamespaces(res);
      if (res.length > 0 && !currentNS) setCurrentNS(res[0].id);
    } catch (err) {
      console.error(err);
      setNamespaces([]);
    }
  }, [token, currentNS]);
  const fetchPods = useCallback(async () => {
    if (!currentNS) return;
    setLoading(true);
    try {
      const res = await getPods(currentNS, token);
      const nextPods = Array.isArray(res) ? res : [];
      if (previousPods.current) {
        const previousByName = new Map(previousPods.current.map((pod) => [pod.name, pod]));
        const newlyUnhealthy = nextPods.filter((pod) => {
          const previous = previousByName.get(pod.name);
          const unhealthy = pod.status !== "Running" || pod.restarts >= 3;
          const wasHealthy = previous && previous.status === "Running" && previous.restarts < 3;
          return wasHealthy && unhealthy;
        });
        if (newlyUnhealthy.length) setHealthAlert(`${newlyUnhealthy.map((pod) => pod.name).join(", ")} için kritik durum algılandı.`);
      }
      previousPods.current = nextPods;
      setAllPods(nextPods);
      setLastRefresh(new Date().toLocaleTimeString());
    } catch (err) {
      console.error(err);
      setAllPods([]);
    } finally {
      setLoading(false);
    }
  }, [currentNS, token]);
  useEffect(() => {
    if (!currentNS || refreshInterval === "off") return undefined;
    const timer = window.setInterval(fetchPods, Number(refreshInterval) * 1000);
    return () => window.clearInterval(timer);
  }, [currentNS, fetchPods, refreshInterval]);
  useEffect(() => {
    previousPods.current = null;
    setHealthAlert("");
  }, [currentNS]);
  useEffect(() => {
    if (token) fetchNamespaces();
  }, [token, fetchNamespaces]);
  useEffect(() => { if (initialNamespace) setCurrentNS(initialNamespace); }, [initialNamespace]);
  useEffect(() => {
    if (currentNS) fetchPods();
  }, [currentNS, fetchPods]);
  useEffect(() => {
    let pods = allPods;
    if (activeGroup !== "All")
      pods = pods.filter((pod) => pod.name.startsWith(activeGroup));
    if (activeStatus !== "All")
      pods = pods.filter((pod) => pod.status === activeStatus);
    setFilteredPods(pods);
  }, [allPods, activeGroup, activeStatus]);
  const groupFilteredPods =
    activeGroup === "All"
      ? allPods
      : allPods.filter((pod) => pod.name.startsWith(activeGroup));
  const healthyPods = allPods.filter((pod) => pod.status === "Running").length;
  const problemPods = allPods.filter((pod) => pod.status !== "Running" && pod.status !== "Succeeded").length;
  const criticalRestarts = allPods.filter((pod) => pod.restarts >= 3).length;
  const showLogs = async (podName) => {
    setLogModal({ podName, logs: "" }); setLogLoading(true);
    try { setLogModal({ podName, logs: await getPodLogs(currentNS, podName, token) }); }
    catch (err) { setLogModal({ podName, logs: err.message }); }
    finally { setLogLoading(false); }
  };
  return (
    <div className="pods-dashboard">
      <header className="pods-dashboard-header">
        <h2 className="pods-dashboard-title">Pod Status</h2>
        <div className="pods-dashboard-controls">
          <select
            className="pods-dashboard-select"
            value={currentNS}
            onChange={(e) => setCurrentNS(e.target.value)}
          >
            {namespaces.map((ns) => (
              <option key={ns.id} value={ns.id}>
                {ns.name}
              </option>
            ))}
          </select>
          <select
            className="pods-dashboard-select pods-dashboard-select-group"
            value={activeGroup}
            onChange={(e) => setActiveGroup(e.target.value)}
          >
            {["All", ...ALLOWED_GROUPS].map((group) => (
              <option key={group} value={group}>
                {group} (
                {group === "All"
                  ? allPods.length
                  : allPods.filter((pod) => pod.name.startsWith(group)).length}
                )
              </option>
            ))}
          </select>
          <select
            className="pods-dashboard-select pods-dashboard-select-status"
            value={activeStatus}
            onChange={(e) => setActiveStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {status} (
                {status === "All"
                  ? groupFilteredPods.length
                  : groupFilteredPods.filter((pod) => pod.status === status)
                      .length}
                )
              </option>
            ))}
          </select>
          <div className="pods-dashboard-refresh">
            <button
              onClick={fetchPods}
              disabled={loading}
              className="pods-dashboard-refresh-button"
            >
              {loading ? "..." : "Yenile"}
            </button>
            {lastRefresh && (
              <span className="pods-dashboard-refresh-time">
                Son Güncelleme: {lastRefresh}
              </span>
            )}
          </div>
          <select className="pods-dashboard-select pods-dashboard-select-auto-refresh" value={refreshInterval} onChange={(e) => setRefreshInterval(e.target.value)} aria-label="Otomatik yenileme aralığı">
            <option value="off">Otomatik yenileme kapalı</option>
            <option value="30">30 sn'de bir yenile</option>
            <option value="60">60 sn'de bir yenile</option>
          </select>
        </div>
      </header>
      {healthAlert && <div className="pods-dashboard-health-alert"><span>{healthAlert}</span><button onClick={() => setHealthAlert("")}>×</button></div>}
      <div className="pods-dashboard-summary">
        <div><span>TOPLAM POD</span><strong>{allPods.length}</strong></div>
        <div className="healthy"><span>RUNNING</span><strong>{healthyPods}</strong></div>
        <div className={problemPods ? "problem" : ""}><span>SORUNLU</span><strong>{problemPods}</strong></div>
        <div className={criticalRestarts ? "problem" : ""}><span>KRİTİK RESTART</span><strong>{criticalRestarts}</strong></div>
      </div>
      <div className="pods-dashboard-table-card">
        <table className="pods-dashboard-table">
          <thead>
            <tr>
              <th>POD</th>
              <th>STATUS</th>
              <th>RESTARTS</th>
              <th>FAIL NEDENİ</th>
              <th>LOG</th>
            </tr>
          </thead>
          <tbody>
            {filteredPods.length > 0 ? (
              filteredPods.map((pod, index) => (
                <tr key={pod.name || index}>
                  <td className="pods-dashboard-name">{pod.name}</td>
                  <td>
                    <span
                      className={`pods-dashboard-badge pods-dashboard-badge-${pod.status.toLowerCase()}`}
                    >
                      {pod.status}
                    </span>
                  </td>
                  <td className={pod.restarts >= 3 ? "pods-dashboard-restarts-critical" : pod.restarts > 0 ? "pods-dashboard-restarts-warning" : ""}>
                    {pod.restarts || 0}{pod.restarts >= 3 && <span className="pods-dashboard-restart-alert"> Kritik</span>}
                  </td>
                  <td>{pod.reason ? <button className="pods-dashboard-detail-button" onClick={() => setReasonModal({ name: pod.name, reason: pod.reason })}>Detayı aç</button> : "-"}</td>
                  <td><button className="pods-dashboard-log-button" onClick={() => showLogs(pod.name)}>Son 50</button></td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="pods-dashboard-empty">
                  Seçili kriterlere uygun pod bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {logModal && <div className="pods-dashboard-modal-backdrop" onClick={() => setLogModal(null)}><section className="pods-dashboard-modal" onClick={(event) => event.stopPropagation()}><div className="pods-dashboard-modal-header"><h3>{logModal.podName} — son 50 log</h3><button onClick={() => setLogModal(null)}>×</button></div><pre>{logLoading ? "Loglar alınıyor..." : logModal.logs}</pre></section></div>}
      {reasonModal && <div className="pods-dashboard-modal-backdrop" onClick={() => setReasonModal(null)}><section className="pods-dashboard-modal" onClick={(event) => event.stopPropagation()}><div className="pods-dashboard-modal-header"><h3>{reasonModal.name} — fail nedeni</h3><button onClick={() => setReasonModal(null)}>×</button></div><p className="pods-dashboard-reason-text">{reasonModal.reason}</p></section></div>}
    </div>
  );
};
export default PodsDashboard;
