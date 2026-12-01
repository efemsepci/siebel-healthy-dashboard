import React, { useEffect, useState } from "react";
import MainLayout from "./layouts/MainLayout";
import { login } from "./services/authService";
import "./styles/app.css";
import { getConfig } from "./services/configService";
import LoginSettings from "./components/LoginSettings";

const App = () => {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [ortam, setOrtam] = useState(localStorage.getItem("ortam"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginConfig, setLoginConfig] = useState(null);
  const [environment, setEnvironment] = useState("mobil");
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [editingLogin, setEditingLogin] = useState(false);

  useEffect(() => {
    getConfig().then((config) => {
      setLoginConfig(config.login);
      setEnvironment(config.login.defaultEnvironment);
    }).catch(() => setLoginError("Giriş yapılandırması alınamadı."));
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError("");
    const selected = loginConfig?.environments?.find((item) => item.id === environment);
    const backendOrtam = selected?.cluster;
    if (!backendOrtam) { setLoginError("Geçerli bir ortam seçin."); setLoading(false); return; }
    try {
      const res = await login(username, password, backendOrtam);
      if (!res.ok) throw new Error("Login failed");
      const data = await res.json();
      if (data.token) {
        setToken(data.token);
        setOrtam(environment);
        localStorage.setItem("token", data.token);
        localStorage.setItem("ortam", environment);
      } else setLoginError("Kimlik bilgileri hatalı.");
    } catch (err) {
      console.error(err);
      setLoginError("Giriş başarısız");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setOrtam(null);
    localStorage.removeItem("token");
    localStorage.removeItem("ortam");
  };

  if (!token)
    return (
      <div className="login-background">
        <div className="login-card">
          <div className="login-header">
            <div className="login-logo-badge">
              <span className="login-logo-letter">S</span>
            </div>
            <h1 className="login-title">
              SIEBEL <span className="login-orange-highlight">HEALTHY</span>{" "}
              DASHBOARD
            </h1>
            <div className="login-divider" />
            <p className="login-subtitle">Cloud Management Console</p>
          </div>
          {editingLogin ? <LoginSettings onSaved={(login) => { setLoginConfig(login); setEnvironment(login.defaultEnvironment); setEditingLogin(false); }} /> : <form onSubmit={handleLogin} className="login-form">
            <div className="login-input-group">
              <label className="login-label">Ortam</label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                className="login-input"
              >
                {(loginConfig?.environments || []).filter((item) => item.enabled).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
            <div className="login-input-group">
              <label className="login-label">Sicil</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Sicil numaranız"
                className="login-input"
                required
              />
            </div>
            <div className="login-input-group">
              <label className="login-label">Şifre</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="login-input"
                required
              />
            </div>
            {loginError && <div className="login-error-box">{loginError}</div>}
            <button type="submit" disabled={loading} className="login-button">
              {loading ? "Bağlanıyor..." : "Giriş Yap"}
            </button>
            <button type="button" className="login-settings-toggle" onClick={() => setEditingLogin(true)}>Giriş ayarlarını düzenle</button>
          </form>}
        </div>
      </div>
    );

  return (
    <MainLayout
      token={token}
      ortam={ortam}
      username={username}
      handleLogout={handleLogout}
    />
  );
};

export default App;
