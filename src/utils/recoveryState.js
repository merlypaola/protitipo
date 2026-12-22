// Captura sincrónicamente los parámetros de recuperación de contraseña de Supabase
// ANTES de que HashRouter o la redirección inicial sobrescriban window.location.hash.

let capturedRecovery = null;
let recoveryFlowActive = false;
let resolvePromise = null;

function parseParamsFromHash(rawHash) {
  if (!rawHash) return new URLSearchParams();
  // Soporta tanto "#access_token=..." como doble hash "#/reset-password#access_token=..."
  const secondHashIdx = rawHash.indexOf("#", 1);
  const tokenSegment =
    secondHashIdx !== -1 ? rawHash.slice(secondHashIdx + 1) : rawHash.slice(1);

  if (
    tokenSegment.includes("access_token=") ||
    tokenSegment.includes("error=") ||
    tokenSegment.includes("type=") ||
    tokenSegment.includes("refresh_token=")
  ) {
    return new URLSearchParams(tokenSegment);
  }
  return new URLSearchParams();
}

function captureInitialRecoveryFromUrl() {
  if (typeof window === "undefined") return;

  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = parseParamsFromHash(window.location.hash);

  const accessToken = hashParams.get("access_token");
  const refreshToken = hashParams.get("refresh_token");
  const type = hashParams.get("type") || searchParams.get("type");
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const recoveryFlag = searchParams.get("recovery") === "true";
  const error = hashParams.get("error") || searchParams.get("error");
  const errorCode =
    hashParams.get("error_code") || searchParams.get("error_code");
  const errorDescription =
    hashParams.get("error_description") || searchParams.get("error_description");

  const isOnResetRoute = window.location.hash.startsWith("#/reset-password");
  const isRecovery =
    recoveryFlag ||
    type === "recovery" ||
    (isOnResetRoute && Boolean(accessToken || code || tokenHash || error));

  if (!isRecovery) return;

  recoveryFlowActive = true;
  capturedRecovery = {
    accessToken,
    refreshToken,
    type,
    code,
    tokenHash,
    error,
    errorCode,
    errorDescription,
  };

  // Limpiar tokens y query params de la barra de direcciones y dirigir a #/reset-password
  const cleanUrl = `${window.location.pathname}#/reset-password`;
  try {
    window.history.replaceState(null, "", cleanUrl);
  } catch {
    window.location.hash = "#/reset-password";
  }
}

captureInitialRecoveryFromUrl();

export function getCapturedRecovery() {
  return capturedRecovery;
}

export function isRecoveryFlowActive() {
  return recoveryFlowActive;
}

export function setRecoveryFlowActive(value) {
  recoveryFlowActive = Boolean(value);
}

export function clearRecoveryState() {
  capturedRecovery = null;
  recoveryFlowActive = false;
  resolvePromise = null;
}

function translateRecoveryError(rawError, rawCode) {
  const combined = `${rawCode || ""} ${rawError || ""}`.toLowerCase();
  if (
    combined.includes("otp_expired") ||
    combined.includes("expired") ||
    combined.includes("invalid")
  ) {
    return "El enlace de recuperación ha expirado o ya fue utilizado. Solicita uno nuevo.";
  }
  if (combined.includes("access_denied")) {
    return "El enlace de recuperación no es válido o fue cancelado. Solicita uno nuevo.";
  }
  return rawError || "No se pudo validar el enlace de recuperación. Solicita uno nuevo.";
}

export function resolveRecoverySession(supabase) {
  if (resolvePromise) return resolvePromise;

  resolvePromise = (async () => {
    const data = capturedRecovery;

    if (data?.error || data?.errorDescription || data?.errorCode) {
      return {
        ok: false,
        error: translateRecoveryError(
          data.errorDescription || data.error,
          data.errorCode,
        ),
      };
    }

    try {
      // 1. Flujo implícito (#access_token=...&refresh_token=...)
      if (data?.accessToken && data?.refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: data.accessToken,
          refresh_token: data.refreshToken,
        });
        if (error) {
          return {
            ok: false,
            error: translateRecoveryError(error.message, error.code),
          };
        }
        return { ok: true };
      }

      // 2. Flujo con token_hash (?token_hash=...&type=recovery)
      if (data?.tokenHash) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: data.tokenHash,
          type: "recovery",
        });
        if (error) {
          return {
            ok: false,
            error: translateRecoveryError(error.message, error.code),
          };
        }
        return { ok: true };
      }

      // 3. Flujo PKCE (?code=...)
      if (data?.code) {
        const { error } = await supabase.auth.exchangeCodeForSession(data.code);
        if (error) {
          return {
            ok: false,
            error: translateRecoveryError(error.message, error.code),
          };
        }
        return { ok: true };
      }

      // 4. Verificar si Supabase ya estableció la sesión automáticamente
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        return {
          ok: false,
          error: translateRecoveryError(sessionError.message, sessionError.code),
        };
      }

      if (session?.user) {
        return { ok: true };
      }

      return {
        ok: false,
        error:
          "No se detectó un enlace de recuperación válido. Solicita uno nuevo desde '¿Olvidaste tu contraseña?'.",
      };
    } catch (err) {
      return {
        ok: false,
        error: translateRecoveryError(err?.message, err?.code),
      };
    }
  })();

  return resolvePromise;
}
