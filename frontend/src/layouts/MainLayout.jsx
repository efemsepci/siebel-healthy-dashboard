import React, { useState } from "react";
import Overview from "../components/Overview";
import PodsDashboard from "../components/PodsDashboard";
import ComponentList from "../components/ComponentList";
import EnvironmentLinks from "../components/EnvironmentLinks";
import EnvironmentRestart from "../components/EnvironmentRestart";
import "../styles/main-layout.css";

const MainLayout = ({ token, ortam, username, handleLogout }) => {
  const [activeMenu, setActiveMenu] = useState("overview");
  const [selectedPod, setSelectedPod] = useState(null);
  const [componentFocus, setComponentFocus] = useState(null);
  const [overviewNamespace, setOverviewNamespace] = useState("");
  const [podNamespace, setPodNamespace] = useState("");
  const selectMenu = (menu, context = null) => {
    setActiveMenu(menu);
    setSelectedPod(null);
    setComponentFocus(menu === "components" ? context : null);
    if (menu === "pods" && context?.namespace) setPodNamespace(context.namespace);
  };
  return (
    <div className="main-layout">
      <aside className="main-sidebar">
        <div className="main-brand">
          <div className="main-logo">S</div>
          <span className="main-brand-text">
            SIEBEL <span className="main-brand-highlight">HEALTHY</span>
          </span>
        </div>
        <nav className="main-nav">
          <div
            className={
              activeMenu === "overview"
                ? "main-nav-item main-nav-item-active"
                : "main-nav-item"
            }
            onClick={() => selectMenu("overview")}
          >
            ⌂ Genel Bakış
          </div>
          <div
            className={
              activeMenu === "pods"
                ? "main-nav-item main-nav-item-active"
                : "main-nav-item"
            }
            onClick={() => selectMenu("pods")}
          >
            ⬢ Pod Statüsü
          </div>
          <div
            className={
              activeMenu === "components"
                ? "main-nav-item main-nav-item-active"
                : "main-nav-item"
            }
            onClick={() => selectMenu("components")}
          >
            ⚙ Component Listesi
          </div>
          <div
            className={
              activeMenu === "environment-links"
                ? "main-nav-item main-nav-item-active"
                : "main-nav-item"
            }
            onClick={() => selectMenu("environment-links")}
          >
            🔗 Ortam Linkleri
          </div>
          <div
            className={
              activeMenu === "environment-restart"
                ? "main-nav-item main-nav-item-active"
                : "main-nav-item"
            }
            onClick={() => selectMenu("environment-restart")}
          >
            🔄 Ortam Restart
          </div>
        </nav>
        <div className="main-footer">
          <div className="main-user">
            <div className="main-user-dot" />
            <span>{username}</span>
          </div>
          <button onClick={handleLogout} className="main-logout">
            Oturumu Kapat
          </button>
        </div>
      </aside>
      <main className="main-content">
        {activeMenu === "overview" ? (
          <Overview
            token={token}
            ortam={ortam}
            onNavigate={selectMenu}
            selectedNamespace={overviewNamespace}
            onNamespaceChange={setOverviewNamespace}
          />
        ) : activeMenu === "pods" ? (
          selectedPod ? (
            <PodDetail pod={selectedPod} onBack={() => setSelectedPod(null)} />
          ) : (
            <PodsDashboard token={token} onSelectPod={setSelectedPod} initialNamespace={podNamespace || overviewNamespace} />
          )
        ) : activeMenu === "components" ? (
          <ComponentList token={token} focus={componentFocus} />
        ) : activeMenu === "environment-links" ? (
          <EnvironmentLinks token={token} ortam={ortam} />
        ) : (
          <EnvironmentRestart token={token} />
        )}
      </main>
    </div>
  );
};

const PodDetail = ({ pod, onBack }) => (
  <div className="pod-detail">
    <button onClick={onBack} className="pod-detail-back">
      ← Geri Dön
    </button>
    <div className="pod-detail-card">
      <h2 className="pod-detail-title">{pod.name}</h2>
      <div className="pod-detail-row">
        <strong>Durum:</strong>
        <span>{pod.status}</span>
      </div>
      <div className="pod-detail-row">
        <strong>Restart Sayısı:</strong>
        <span>{pod.restarts}</span>
      </div>
    </div>
  </div>
);
export default MainLayout;
