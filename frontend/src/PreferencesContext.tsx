import axios from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";
import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  type InterfacePreferences,
} from "./preferences";

const API = "http://localhost:8000/api";
const GUEST_STORAGE_KEY = "konsp.preferences.guest";
const SAVE_DELAY_MS = 700;

type SaveStatus = "idle" | "unsaved" | "saving" | "saved" | "error";

interface PreferencesContextValue {
  preferences: InterfacePreferences;
  isLoaded: boolean;
  saveStatus: SaveStatus;
  error: string | null;
  updatePreferences: (changes: Partial<InterfacePreferences>) => void;
  resetPreferences: () => void;
  savePreferences: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function getErrorMessage(error: unknown): string {
  if (
    axios.isAxiosError(error) &&
    typeof error.response?.data?.detail === "string"
  ) {
    return error.response.data.detail;
  }
  return "Не удалось сохранить настройки интерфейса.";
}

function applyPreferences(preferences: InterfacePreferences): void {
  const root = document.documentElement;
  root.dataset.theme = preferences.theme;
  root.dataset.accent = preferences.accent;
  root.dataset.glow = preferences.glow;
  root.dataset.gradients = preferences.gradients ? "on" : "off";
  root.dataset.glass = preferences.glass ? "on" : "off";
  root.dataset.textSize = preferences.text_size;
  root.dataset.compactUi = preferences.compact_ui ? "on" : "off";
  root.dataset.cardDensity = String(preferences.card_density);
  root.dataset.borderRadius = String(preferences.border_radius);
  root.dataset.animations = preferences.animations ? "on" : "off";
  root.style.setProperty("--brand-radius", `${preferences.border_radius}px`);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadedToken, setLoadedToken] = useState<string | null | undefined>();
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const preferencesRef = useRef(preferences);
  const revisionRef = useRef(0);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    revisionRef.current += 1;
    preferencesRef.current = DEFAULT_PREFERENCES;
    setPreferences(DEFAULT_PREFERENCES);
    setIsLoaded(false);
    setLoadedToken(undefined);
    setIsDirty(false);
    setSaveStatus("idle");
    setError(null);

    if (!token) {
      try {
        const saved = localStorage.getItem(GUEST_STORAGE_KEY);
        const next = saved
          ? parsePreferences(JSON.parse(saved) as unknown)
          : DEFAULT_PREFERENCES;
        if (active) {
          preferencesRef.current = next;
          setPreferences(next);
          setIsLoaded(true);
          setLoadedToken(null);
          applyPreferences(next);
        }
      } catch {
        if (active) {
          setError("Не удалось загрузить локальные настройки.");
          setSaveStatus("error");
          setIsLoaded(true);
          setLoadedToken(null);
          applyPreferences(DEFAULT_PREFERENCES);
        }
      }
      return () => {
        active = false;
      };
    }

    void axios
      .get(`${API}/users/me/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        if (!active) return;
        const next = parsePreferences(data);
        preferencesRef.current = next;
        setPreferences(next);
        setIsLoaded(true);
        setLoadedToken(token);
        applyPreferences(next);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(getErrorMessage(requestError));
        setSaveStatus("error");
        setIsLoaded(true);
        setLoadedToken(token);
        applyPreferences(DEFAULT_PREFERENCES);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const savePreferences = useCallback(async () => {
    if (!isLoaded || loadedToken !== token) return;
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const snapshot = preferencesRef.current;
    const revision = revisionRef.current;
    setSaveStatus("saving");
    setError(null);

    try {
      if (token) {
        await axios.put(`${API}/users/me/settings`, snapshot, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
      }
      if (revision === revisionRef.current) {
        setIsDirty(false);
        setSaveStatus("saved");
      }
    } catch (requestError: unknown) {
      if (revision === revisionRef.current) {
        setError(getErrorMessage(requestError));
        setSaveStatus("error");
      }
    }
  }, [isLoaded, loadedToken, token]);

  const updatePreferences = useCallback(
    (changes: Partial<InterfacePreferences>) => {
      if (!isLoaded || loadedToken !== token) return;
      const next = { ...preferencesRef.current, ...changes };
      if (
        Object.keys(changes).every(
          (key) =>
            preferencesRef.current[key as keyof InterfacePreferences] ===
            next[key as keyof InterfacePreferences],
        )
      ) {
        return;
      }

      revisionRef.current += 1;
      preferencesRef.current = next;
      setPreferences(next);
      setIsDirty(true);
      setSaveStatus("unsaved");
      setError(null);
      applyPreferences(next);
    },
    [isLoaded, loadedToken, token],
  );

  const resetPreferences = useCallback(() => {
    updatePreferences(DEFAULT_PREFERENCES);
  }, [updatePreferences]);

  useEffect(() => {
    if (!isLoaded || !isDirty || !preferences.auto_save_settings) return;

    saveTimerRef.current = setTimeout(() => {
      void savePreferences();
    }, SAVE_DELAY_MS);

    return () => {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [isDirty, isLoaded, preferences, savePreferences]);

  useEffect(() => {
    applyPreferences(
      isLoaded && loadedToken === token ? preferences : DEFAULT_PREFERENCES,
    );
  }, [isLoaded, loadedToken, preferences, token]);

  const preferencesReady = isLoaded && loadedToken === token;

  return (
    <PreferencesContext.Provider
      value={{
        preferences: preferencesReady ? preferences : DEFAULT_PREFERENCES,
        isLoaded: preferencesReady,
        saveStatus,
        error,
        updatePreferences,
        resetPreferences,
        savePreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences должен использоваться внутри PreferencesProvider");
  }
  return context;
}
