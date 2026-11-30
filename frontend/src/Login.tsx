
import { useState, FormEvent } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import "./login.css";

const API = "http://localhost:8000/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        await axios.post(`${API}/register`, {
          email,
          password,
        });
      }

      const formData = new URLSearchParams();
      formData.append("username", email);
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
            : "Неверный email или пароль."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <h2 className="login-brand">
          📚 OCR Конспекты
        </h2>

        <h3 className="login-title">
          {isRegister ? "Регистрация" : "Вход"}
        </h3>

        <label className="login-label" htmlFor="login-email">Email</label>
        <input
          id="login-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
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
    </main>
  );
}
