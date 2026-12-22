import React, { useState, useEffect } from "react";
import { motion as Motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./services/supabaseClient";
import "./FormStyles.css";

const useTheme = () => {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return { theme, toggleTheme };
};

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError("Por favor ingresa tu correo electrónico.");
      return;
    }

    setLoading(true);

    try {
      const redirectTo = `${window.location.origin}/?recovery=true`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        { redirectTo },
      );

      if (resetError) {
        const msg = (resetError.message || "").toLowerCase();
        const isConnectionError =
          resetError.name === "AuthRetryableFetchError" ||
          msg.includes("failed to fetch") ||
          msg.includes("networkerror");

        if (isConnectionError) {
          throw new Error(
            "No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.",
          );
        }

        if (
          resetError.status === 429 ||
          msg.includes("rate limit") ||
          msg.includes("security purposes") ||
          msg.includes("for security")
        ) {
          throw new Error(
            "Ya solicitaste un correo hace poco. Espera unos segundos antes de volver a intentarlo.",
          );
        }

        if (resetError.status >= 500 || msg.includes("unexpected_failure")) {
          throw new Error(
            "No se pudo enviar el correo de recuperación en este momento. Verifica el servicio de correo del servidor o intenta más tarde.",
          );
        }

        throw new Error(
          resetError.message ||
            "No se pudo procesar la solicitud. Intenta nuevamente.",
        );
      }

      setSent(true);
    } catch (err) {
      console.error("❌ Error al solicitar recuperación:", err);
      setError(
        err?.message || "Hubo un error al enviar el correo de recuperación.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modern-form-container">
      <button
        type="button"
        className="theme-toggle-form"
        onClick={toggleTheme}
        aria-label={`Cambiar a modo ${theme === "light" ? "oscuro" : "claro"}`}
        title={`Modo ${theme === "light" ? "oscuro" : "claro"}`}
      >
        {theme === "light" ? "🌙" : "☀️"}
      </button>

      <Motion.div
        className="modern-form-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="modern-form-header">
          <Motion.button
            type="button"
            className="modern-back-button"
            onClick={() => navigate("/login")}
            aria-label="Volver al inicio de sesión"
            whileHover={{ scale: 1.05, x: -3 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="back-icon" viewBox="0 0 24 24" fill="none">
              <path
                d="M15 18L9 12L15 6"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Motion.button>

          <Motion.h2
            className="modern-form-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
          >
            🔑 Recuperar Contraseña
          </Motion.h2>
        </div>

        {sent ? (
          <Motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
          >
            <div className="modern-success-message">
              <span className="error-icon">✅</span>
              <div>
                <strong>¡Correo enviado!</strong>
                <p style={{ margin: "0.35rem 0 0" }}>
                  Si existe una cuenta asociada a <strong>{email.trim()}</strong>,
                  recibirás un enlace para crear una nueva contraseña.
                </p>
              </div>
            </div>

            <p className="modern-info-text">
              💡 Revisa tu bandeja de entrada y también la carpeta de{" "}
              <strong>Spam / Correo no deseado</strong>.
            </p>

            <Motion.button
              type="button"
              onClick={() => navigate("/login")}
              className="modern-btn-submit"
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span>🚀 Volver a Iniciar Sesión</span>
              <div className="btn-shine"></div>
            </Motion.button>

            <div className="modern-form-links">
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setError("");
                }}
                className="modern-form-link"
                style={{ background: "transparent", border: "none", cursor: "pointer" }}
              >
                🔄 Usar otro correo
              </button>
            </div>
          </Motion.div>
        ) : (
          <Motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <p className="modern-info-text">
              Ingresa el correo con el que te registraste y te enviaremos un enlace
              para restablecer tu contraseña.
            </p>

            <div className="modern-input-group">
              <input
                type="email"
                id="forgot-email"
                className={`modern-input ${error ? "error" : ""}`}
                placeholder=" "
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
              <label htmlFor="forgot-email" className="modern-floating-label">
                📧 Correo electrónico
              </label>
              <div className="modern-input-border"></div>
            </div>

            {error && (
              <Motion.div
                className="modern-error-message"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <span className="error-icon">⚠️</span>
                <span>{error}</span>
              </Motion.div>
            )}

            <Motion.button
              type="submit"
              disabled={loading}
              className={`modern-btn-submit ${loading ? "loading" : ""}`}
              whileHover={!loading ? { scale: 1.02, y: -2 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
            >
              {loading ? (
                <>
                  <div className="loading-spinner"></div>
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <span>📨 Enviar enlace</span>
                  <div className="btn-shine"></div>
                </>
              )}
            </Motion.button>

            <div className="modern-form-links">
              <Link to="/login" className="modern-form-link">
                ← Volver a Iniciar Sesión
              </Link>
            </div>
          </Motion.form>
        )}
      </Motion.div>
    </div>
  );
};

export default ForgotPassword;
