import React, { useState, useEffect } from "react";
import { motion as Motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./services/supabaseClient";
import {
  resolveRecoverySession,
  clearRecoveryState,
  setRecoveryFlowActive,
} from "./utils/recoveryState";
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

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    let active = true;
    setRecoveryFlowActive(true);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" && session) {
        setSessionReady(true);
        setVerifying(false);
        setError("");
      }
    });

    resolveRecoverySession(supabase).then((result) => {
      if (!active) return;
      if (result.ok) {
        setSessionReady(true);
        setError("");
      } else {
        setSessionReady(false);
        setError(result.error);
      }
      setVerifying(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        const msg = (updateError.message || "").toLowerCase();
        if (msg.includes("different from the old") || msg.includes("same_password")) {
          throw new Error(
            "La nueva contraseña debe ser diferente a tu contraseña anterior.",
          );
        }
        if (msg.includes("session") || msg.includes("expired")) {
          throw new Error(
            "Tu sesión de recuperación expiró. Solicita un nuevo enlace.",
          );
        }
        throw new Error(
          updateError.message || "No se pudo actualizar la contraseña.",
        );
      }

      clearRecoveryState();
      await supabase.auth.signOut();
      setSuccess(true);
    } catch (err) {
      console.error("❌ Error actualizando contraseña:", err);
      setError(
        err?.message || "Hubo un error al guardar tu nueva contraseña.",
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
            onClick={() => {
              clearRecoveryState();
              navigate("/login");
            }}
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
            🔐 Nueva Contraseña
          </Motion.h2>
        </div>

        {verifying ? (
          <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
            <div
              className="loading-spinner"
              style={{
                margin: "0 auto 1rem",
                borderColor: "rgba(14, 165, 233, 0.25)",
                borderTopColor: "var(--primary)",
                width: "32px",
                height: "32px",
              }}
            />
            <p className="modern-info-text">
              Verificando enlace de recuperación...
            </p>
          </div>
        ) : success ? (
          <Motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className="modern-success-message">
              <span className="error-icon">✅</span>
              <div>
                <strong>¡Contraseña actualizada!</strong>
                <p style={{ margin: "0.35rem 0 0" }}>
                  Tu contraseña se cambió correctamente. Ya puedes iniciar sesión con
                  tus nuevos datos.
                </p>
              </div>
            </div>

            <Motion.button
              type="button"
              onClick={() => navigate("/login")}
              className="modern-btn-submit"
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span>🚀 Ir a Iniciar Sesión</span>
              <div className="btn-shine"></div>
            </Motion.button>
          </Motion.div>
        ) : !sessionReady ? (
          <div>
            <div className="modern-error-message">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>

            <Motion.button
              type="button"
              onClick={() => {
                clearRecoveryState();
                navigate("/forgot-password");
              }}
              className="modern-btn-submit"
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span>📨 Solicitar nuevo enlace</span>
              <div className="btn-shine"></div>
            </Motion.button>

            <div className="modern-form-links">
              <Link
                to="/login"
                className="modern-form-link"
                onClick={() => clearRecoveryState()}
              >
                ← Volver a Iniciar Sesión
              </Link>
            </div>
          </div>
        ) : (
          <Motion.form
            onSubmit={handleUpdatePassword}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <p className="modern-info-text">
              Escribe tu nueva contraseña (mínimo 6 caracteres).
            </p>

            <div className="modern-input-group">
              <input
                type={showPassword ? "text" : "password"}
                id="new-password"
                className={`modern-input ${error ? "error" : ""}`}
                placeholder=" "
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoFocus
              />
              <label htmlFor="new-password" className="modern-floating-label">
                🔒 Nueva contraseña
              </label>
              <button
                type="button"
                className="modern-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "🙈" : "👁️‍🗨️"}
              </button>
              <div className="modern-input-border"></div>
            </div>

            <div className="modern-input-group">
              <input
                type={showConfirmPassword ? "text" : "password"}
                id="confirm-new-password"
                className={`modern-input ${error ? "error" : ""}`}
                placeholder=" "
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
              <label
                htmlFor="confirm-new-password"
                className="modern-floating-label"
              >
                🔐 Confirmar contraseña
              </label>
              <button
                type="button"
                className="modern-password-toggle"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? "🙈" : "👁️‍🗨️"}
              </button>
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
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <span>💾 Guardar contraseña</span>
                  <div className="btn-shine"></div>
                </>
              )}
            </Motion.button>
          </Motion.form>
        )}
      </Motion.div>
    </div>
  );
};

export default ResetPassword;
