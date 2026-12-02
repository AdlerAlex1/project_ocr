
import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Settings, X } from "lucide-react";
import { useAuth } from "./AuthContext";
import InterfaceSettingsPanel from "./components/InterfaceSettingsPanel";
import "./login.css";

const API = "http://localhost:8000/api";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        await axios.post(`${API}/register`, {
          email: identifier,
          password,
        });
      }

      const formData = new URLSearchParams();
      formData.append("username", identifier);
      formData.append("password", password);

      const response = await axios.post(`${API}/token`, formData, {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      login(response.data.access_token);
      navigate("/");
    } catch (err: any) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : isRegister
            ? "Не удалось зарегистрироваться. Возможно, email уже занят."
            : "Неверный логин или пароль."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <button
        type="button"
        className="login-settings-trigger"
        onClick={() => setShowSettings(true)}
        aria-label="Настройки интерфейса"
        title="Настройки интерфейса"
      >
        <Settings size={19} aria-hidden="true" />
      </button>
      <form className="login-card" onSubmit={handleSubmit}>
        <h2 className="login-brand">
          Конспектолог
        </h2>

        <h3 className="login-title">
          {isRegister ? "Регистрация" : "Вход"}
        </h3>

        <label className="login-label" htmlFor="login-identifier">
          {isRegister ? "Email" : "Email или логин"}
        </label>
        <input
          id="login-identifier"
          type={isRegister ? "email" : "text"}
          inputMode={isRegister ? "email" : "text"}
          autoComplete={isRegister ? "email" : "username"}
          placeholder={isRegister ? "name@example.com" : "Email или логин"}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
          className="login-input"
        />

        <label className="login-label" htmlFor="login-password">Пароль</label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="login-input"
        />

        {error && (
          <p className="login-error" role="alert">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="login-submit"
        >
          {loading
            ? "Подождите..."
            : isRegister
              ? "Зарегистрироваться"
              : "Войти"}
        </button>

        <p className="login-switch">
          {isRegister ? "Уже есть аккаунт?" : "Нет аккаунта?"}
          {" "}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }}
            className="login-switch-button"
          >
            {isRegister ? "Войти" : "Регистрация"}
          </button>
        </p>
      </form>

      {showSettings && (
        <div
          className="guest-settings-overlay"
          onClick={() => setShowSettings(false)}
        >
          <section
            className="guest-settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <h2 id="guest-settings-title">Настройки интерфейса</h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Закрыть настройки"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <InterfaceSettingsPanel />
          </section>
        </div>
      )}
    </main>
  );
}
