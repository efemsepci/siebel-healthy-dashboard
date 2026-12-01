import React, { useEffect, useMemo, useState } from "react";
import "../styles/component-list.css";

import {
  getNamespaces,
  getComponents,
  restartComponent,
} from "../services/componentService";

const ComponentList = ({ token, focus }) => {
  const [namespaces, setNamespaces] = useState([]);
  const [currentNS, setCurrentNS] = useState("");
  const [components, setComponents] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [restartingComponents, setRestartingComponents] = useState({});
  const [openMenu, setOpenMenu] = useState(null);
  const [reasonModal, setReasonModal] = useState(null);

  useEffect(() => {
    if (!token) return;

    loadNamespaces();
  }, [token]);

  const loadNamespaces = async () => {
    try {
      const data = await getNamespaces(token);

      if (Array.isArray(data)) {
        setNamespaces(data);
      }
    } catch {
      setError("Projeler yüklenemedi.");
    }
  };

  const handleNSChange = (namespace) => {
    setCurrentNS(namespace);
    setComponents([]);
    setSearchTerm("");
  };

  const fetchComponents = async () => {
    if (!currentNS) return;

    setLoading(true);
    setError("");
    setComponents([]);

    try {
      const data = await getComponents(currentNS, token);

      const allowedAliases = ["SES0", "SES1", "SES2"];

      const filteredComponents = data.components
        .filter((component) => allowedAliases.includes(component.svName))
        .map((component) => ({
          pod: component.pod || `siebel-ses-${component.svName.slice(-1)}`,
          alias: component.svName,
          name: component.alias,
          status: component.status,
          reason: component.reason,
        }));

      setComponents(filteredComponents);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!focus?.namespace || !focus?.component) return;
    setCurrentNS(focus.namespace);
    setSearchTerm(focus.component);
  }, [focus]);

  useEffect(() => {
    if (focus?.namespace && currentNS === focus.namespace) fetchComponents();
  // The navigation payload intentionally triggers one query for the selected component.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, currentNS]);

  const filteredComponents = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();

    if (!normalizedSearchTerm) {
      return components;
    }

    return components.filter((component) =>
      component.name?.toLowerCase().includes(normalizedSearchTerm),
    );
  }, [components, searchTerm]);

  const handleRestart = async (pod, alias, status) => {
    if (!currentNS) return;

    if (!["Online", "Running"].includes(status)) {
      alert(`Bu component restart edilemez. Durum: ${status}`);
      return;
    }

    const confirmed = window.confirm(
      `${pod} podundaki ${alias} componenti restart edilecek. Devam etmek istiyor musunuz?`,
    );

    if (!confirmed) return;

    const componentKey = `${pod}-${alias}`;

    setRestartingComponents((prev) => ({
      ...prev,
      [componentKey]: true,
    }));

    setError("");

    try {
      console.log({
        currentNS,
        alias,
        status,
        pod,
      });
      await restartComponent(currentNS, alias, status, pod);

      alert(`${pod} podundaki ${alias} başarıyla restart edildi.`);

      await fetchComponents();
    } catch (err) {
      console.error(err);
      setError(err.message || "Bir hata oluştu");
    } finally {
      setRestartingComponents((prev) => ({
        ...prev,
        [componentKey]: false,
      }));
    }
  };
  const getBadgeClass = (status) =>
    status === "Online" || status === "Running"
      ? "status-online"
      : "status-offline";

  return (
    <div className="component-list-container">
      <h2 className="component-list-title">⚙ Siebel Component Manager</h2>

      <div className="component-list-filter-bar">
        <div className="component-list-group">
          <label className="component-list-label">PROJE</label>

          <select
            className="component-list-select"
            value={currentNS}
            onChange={(event) => handleNSChange(event.target.value)}
          >
            <option value="">-- Proje Seçin --</option>

            {namespaces.map((namespace) => (
              <option key={namespace.id} value={namespace.id}>
                {namespace.name}
              </option>
            ))}
          </select>
        </div>

        <button
          className="component-list-search-btn"
          onClick={fetchComponents}
          disabled={loading}
        >
          {loading ? "Sorgulanıyor..." : "Bileşenleri Getir"}
        </button>

        <div className="component-list-group">
          <label className="component-list-label">COMPONENT ARA</label>

          <input
            type="search"
            className="component-list-search-input"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Component adı..."
          />
        </div>
      </div>

      {error && <div className="component-list-error">{error}</div>}

      <div className="component-list-card">
        <table className="component-list-table">
          <thead>
            <tr className="component-list-thead">
              <th className="pod-column">POD</th>
              <th className="name-column">Component Name</th>
              <th className="status-column">Status</th>
              <th>Fail Nedeni</th>
              <th className="restart-column">Action</th>
            </tr>
          </thead>

          <tbody>
            {filteredComponents.map((component) => {
              const componentKey = `${component.pod}-${component.name}`;
              const isRestarting = restartingComponents[componentKey];

              return (
                <tr key={componentKey} className="component-list-row">
                  <td className="component-list-td-bold">{component.alias}</td>

                  <td className="component-list-td">{component.name}</td>

                  <td className="component-list-td-center">
                    <span
                      className={`status-badge ${getBadgeClass(component.status)}`}
                    >
                      {component.status}
                    </span>
                  </td>
                  <td className="component-list-td-center">{component.reason ? <button className="component-list-detail-button" onClick={() => setReasonModal({ name: component.name, reason: component.reason })}>Detayı aç</button> : "-"}</td>

                  <td className="component-list-td-center">
                    <div className="action-menu">
                      <button
                        className="action-menu-button"
                        onClick={() =>
                          setOpenMenu(
                            openMenu === componentKey ? null : componentKey,
                          )
                        }
                        disabled={isRestarting}
                      >
                        ⋮
                      </button>

                      {openMenu === componentKey && (
                        <div className="action-menu-dropdown">
                          <button
                            className="action-menu-item"
                            onClick={() => {
                              setOpenMenu(null);
                              handleRestart(
                                component.alias,
                                component.name,
                                component.status,
                              );
                            }}
                            disabled={
                              isRestarting ||
                              (component.status !== "Online" &&
                                component.status !== "Running")
                            }
                          >
                            Restart
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredComponents.length === 0 && !loading && (
              <tr>
                <td colSpan="5" className="component-list-empty">
                  {searchTerm
                    ? "Aramanıza uygun component bulunamadı."
                    : "Seçim yapıp sorgulamayı başlatın."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {reasonModal && <div className="component-list-modal-backdrop" onClick={() => setReasonModal(null)}><section className="component-list-modal" onClick={(event) => event.stopPropagation()}><div><h3>{reasonModal.name} — fail nedeni</h3><button onClick={() => setReasonModal(null)}>×</button></div><p>{reasonModal.reason}</p></section></div>}
    </div>
  );
};

export default ComponentList;
