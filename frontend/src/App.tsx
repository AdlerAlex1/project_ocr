import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { BookOpen, CircleHelp, Plus, UserRound } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { PreferencesProvider, usePreferences } from "./PreferencesContext";
import "./App.css";
import Login from "./Login";
import AccountDashboard from "./components/AccountDashboard";
import FAQ from "./components/FAQ";
import ImagePreview from "./components/ImagePreview";
import DocumentEditor from "./components/editor/DocumentEditor";
import type {
  Note,
  NoteAnnotations,
  Subject,
} from "./components/editor/editor.types";

const API = "http://localhost:8000/api";
const DEFAULT_SUBJECT = "Без предмета";

interface UserProfile {
  email: string;
  username: string | null;
}

interface ProfileUpdateResponse extends UserProfile {
  access_token: string;
}

function getApiError(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;
  const data: unknown = error.response?.data;
  if (
    typeof data === "object" &&
    data !== null &&
    "detail" in data &&
    typeof data.detail === "string"
  ) {
    return data.detail;
  }
  return fallback;
}

function getEmailFromToken(token: string | null): string | null {
  const encodedPayload = token?.split(".")[1];
  if (!encodedPayload) return null;

  try {
    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payloadText = new TextDecoder().decode(
      Uint8Array.from(atob(paddedBase64), (character) =>
        character.charCodeAt(0),
      ),
    );
    const payload: unknown = JSON.parse(payloadText);
    if (
      typeof payload === "object" &&
      payload !== null &&
      "sub" in payload &&
      typeof payload.sub === "string"
    ) {
      return payload.sub;
    }
  } catch {
    return null;
  }

  return null;
}

function MainPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSection, setActiveSection] = useState<"notes" | "subjects">(
    "notes",
  );
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [showSubjectCandidates, setShowSubjectCandidates] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [selectedUploadSubject, setSelectedUploadSubject] =
    useState(DEFAULT_SUBJECT);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [isCreatingSubject, setIsCreatingSubject] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showOcrEditor, setShowOcrEditor] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [showFaq, setShowFaq] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [annotationCount, setAnnotationCount] = useState<number | null>(null);
  const [isAnnotationStatsLoading, setIsAnnotationStatsLoading] = useState(false);
  const [annotationStatsError, setAnnotationStatsError] = useState<string | null>(null);
  const [annotationStatsRetry, setAnnotationStatsRetry] = useState(0);
  const [selectedPdfUrl, setSelectedPdfUrl] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);
  const [visibleNoteCount, setVisibleNoteCount] = useState(0);
  const { token, login, logout } = useAuth();
  const {
    preferences,
    isLoaded: arePreferencesLoaded,
    updatePreferences,
  } = usePreferences();
  const navigate = useNavigate();
  const notesHeadingRef = useRef<HTMLHeadingElement>(null);
  const preferencesIdentityRef = useRef<string | null>(null);
  const sectionRestoreRef = useRef(false);
  const userEmail = useMemo(() => getEmailFromToken(token), [token]);
  const sortedNotes = useMemo(() => {
    const ordered = [...notes];
    if (preferences.note_sort === "title") {
      return ordered.sort((first, second) =>
        first.filename.localeCompare(second.filename, "ru", {
          sensitivity: "base",
        }),
      );
    }

    return ordered.sort((first, second) => {
      const firstDate = first.created_at
        ? new Date(first.created_at).getTime()
        : 0;
      const secondDate = second.created_at
        ? new Date(second.created_at).getTime()
        : 0;
      return preferences.note_sort === "newest"
        ? secondDate - firstDate
        : firstDate - secondDate;
    });
  }, [notes, preferences.note_sort]);
  const displayedNotes =
    preferences.notes_per_page === 0
      ? sortedNotes
      : sortedNotes.slice(
          0,
          Math.max(preferences.notes_per_page, visibleNoteCount),
        );

  const api = useMemo(
    () =>
      axios.create({
        baseURL: API,
        headers: { Authorization: `Bearer ${token}` },
      }),
    [token],
  );

  const loadNotes = useCallback(() => {
    setIsInitialLoading(true);
    api.get<Note[]>("/notes")
      .then((res) => setNotes(res.data))
      .catch(() => logout())
      .finally(() => setIsInitialLoading(false));
  }, [api, logout]);

  const loadSubjects = useCallback(() => {
    setSubjectsLoading(true);
    api.get<Subject[]>("/subjects")
      .then(({ data }) => {
        setSubjects(data);
        setSubjectError(null);
      })
      .catch((error: unknown) => {
        setSubjectError(getApiError(error, "Не удалось загрузить предметы."));
      })
      .finally(() => setSubjectsLoading(false));
  }, [api]);

  useEffect(() => {
    if (!token) navigate("/login");
    else {
      loadNotes();
      loadSubjects();
    }
  }, [loadNotes, loadSubjects, navigate, token]);

  useEffect(() => {
    if (!arePreferencesLoaded) return;
    const identity = userEmail ?? "guest";
    if (preferencesIdentityRef.current === identity) return;

    preferencesIdentityRef.current = identity;
    sectionRestoreRef.current = true;
    setActiveSection(
      preferences.remember_last_section ? preferences.last_section : "notes",
    );
  }, [
    arePreferencesLoaded,
    preferences.last_section,
    preferences.remember_last_section,
    userEmail,
  ]);

  useEffect(() => {
    if (!arePreferencesLoaded) return;
    if (sectionRestoreRef.current) {
      sectionRestoreRef.current = false;
      return;
    }
    if (preferences.remember_last_section) {
      updatePreferences({ last_section: activeSection });
    }
  }, [
    activeSection,
    arePreferencesLoaded,
    preferences.remember_last_section,
    updatePreferences,
  ]);

  useEffect(() => {
    setVisibleNoteCount(
      preferences.notes_per_page === 0
        ? notes.length
        : preferences.notes_per_page,
    );
  }, [notes.length, preferences.note_sort, preferences.notes_per_page]);

  const handleCreateSubject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = subjectName.trim();
    if (!name || isCreatingSubject) return;

    setIsCreatingSubject(true);
    setSubjectError(null);
    try {
      const { data } = await api.post<Subject>("/subjects", { name });
      setSubjects((current) =>
        [...current, data].sort((first, second) =>
          first.name.localeCompare(second.name, "ru"),
        ),
      );
      setSelectedSubject(data);
      setSubjectName("");
      setShowSubjectCandidates(false);
    } catch (error: unknown) {
      setSubjectError(getApiError(error, "Не удалось создать предмет."));
    } finally {
      setIsCreatingSubject(false);
    }
  };

  const handleAssignSubject = async (note: Note, subject: string) => {
    setSubjectError(null);
    try {
      const { data } = await api.patch<Note>(
        `/notes/${note.id}/subject`,
        { subject },
      );
      setNotes((current) =>
        current.map((item) => (item.id === note.id ? data : item)),
      );
      setSelectedNote((current) =>
        current?.id === note.id ? data : current,
      );
    } catch (error: unknown) {
      setSubjectError(
        getApiError(error, "Не удалось изменить предмет конспекта."),
      );
    }
  };

  useEffect(() => {
    if (!showAccount || isInitialLoading) return;

    let isActive = true;
    const imageNotes = notes.filter(
      (note) => !note.filename.toLowerCase().endsWith(".pdf"),
    );

    void Promise.all(
      imageNotes.map((note) =>
        api.get<NoteAnnotations | null>(`/notes/${note.id}/annotations`),
      ),
    )
      .then((responses) => {
        if (isActive) {
          setAnnotationCount(
            responses.filter(({ data }) => data !== null).length,
          );
        }
      })
      .catch(() => {
        if (isActive) {
          setAnnotationCount(null);
          setAnnotationStatsError(
            "Не удалось загрузить статистику аннотаций.",
          );
        }
      })
      .finally(() => {
        if (isActive) setIsAnnotationStatsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [api, annotationStatsRetry, isInitialLoading, notes, showAccount]);

  useEffect(() => {
    if (!showAccount) return;

    let isActive = true;
    setIsProfileLoading(true);
    setProfileLoadError(null);
    api.get<UserProfile>("/users/me")
      .then(({ data }) => {
        if (isActive) setProfile(data);
      })
      .catch((error: unknown) => {
        if (isActive) {
          setProfileLoadError(
            getApiError(error, "Не удалось загрузить данные профиля."),
          );
        }
      })
      .finally(() => {
        if (isActive) setIsProfileLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [api, showAccount]);

  const handleSaveProfile = async (email: string, username: string) => {
    try {
      const { data } = await api.patch<ProfileUpdateResponse>("/users/me", {
        email,
        username,
      });
      login(data.access_token);
      setProfile({ email: data.email, username: data.username });
      setProfileLoadError(null);
    } catch (error: unknown) {
      throw new Error(
        getApiError(error, "Не удалось сохранить изменения профиля."),
      );
    }
  };

  const openAccount = () => {
    setAnnotationCount(null);
    setAnnotationStatsError(null);
    setIsAnnotationStatsLoading(true);
    setIsProfileLoading(true);
    setProfileLoadError(null);
    setAnnotationStatsRetry((retry) => retry + 1);
    setShowAccount(true);
  };

  const retryAnnotationStats = () => {
    setAnnotationCount(null);
    setAnnotationStatsError(null);
    setIsAnnotationStatsLoading(true);
    setAnnotationStatsRetry((retry) => retry + 1);
  };

  const openNotesFromAccount = () => {
    setShowAccount(false);
    setActiveSection("notes");
    window.requestAnimationFrame(() => {
      notesHeadingRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const closeViewer = () => {
    if (selectedPdfUrl) URL.revokeObjectURL(selectedPdfUrl);
    setSelectedPdfUrl(null);
    setSelectedNote(null);
    setIsEditing(false);
    setShowOcrEditor(false);
    setShowImagePreview(false);
  };

  const handleOpenNote = async (note: Note) => {
    const isPdf = note.filename.toLowerCase().endsWith(".pdf");
    setIsEditing(false);
    setShowImagePreview(false);
    setShowOcrEditor(!isPdf);
    setSelectedNote(note);

    if (isPdf) {
      try {
        const response = await api.get(`/notes/${note.id}/file`, {
          responseType: "blob",
        });
        const url = URL.createObjectURL(response.data);
        setSelectedPdfUrl((oldUrl) => {
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          return url;
        });
      } catch {
        setSelectedNote(null);
        alert("Не удалось открыть PDF-файл");
      }
    } else {
      if (selectedPdfUrl) URL.revokeObjectURL(selectedPdfUrl);
      setSelectedPdfUrl(null);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
      "application/pdf": [".pdf"],
    },
    onDrop: async (files) => {
      if (!files.length) return;
      setLoading(true);
      const formData = new FormData();
      formData.append("file", files[0]);
      formData.append("subject", selectedUploadSubject);
      try {
        await api.post("/notes", formData);
        loadNotes();
      } catch (error: any) {
        alert(error.response?.data?.detail || "Ошибка загрузки файла");
      } finally {
        setLoading(false);
      }
    },
  });

  const renderNote = (note: Note) => {
    const isPdf = note.filename.toLowerCase().endsWith(".pdf");
    return (
      <li
        key={note.id}
        onClick={() => handleOpenNote(note)}
        className={`file-item clickable notes-layout-${preferences.notes_view} notes-detail-${preferences.notes_detail}`}
      >
        <div className="file-info">
          <span className="file-name">{note.filename}</span>
          <span
            className={`status-badge ${
              isPdf || note.status === "done"
                ? "status-done"
                : "status-pending"
            }`}
          >
            {isPdf ? "PDF" : note.status === "done" ? "Готово" : "Ошибка OCR"}
          </span>
          <select
            className="note-subject-select"
            aria-label={`Предмет для конспекта ${note.filename}`}
            value={note.subject || DEFAULT_SUBJECT}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => {
              event.stopPropagation();
              void handleAssignSubject(note, event.target.value);
            }}
          >
            <option value={DEFAULT_SUBJECT}>{DEFAULT_SUBJECT}</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.name}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={(event) => handleDelete(note.id, event)}
          className="btn-icon"
          title="Удалить конспект"
          aria-label={`Удалить конспект ${note.filename}`}
        >
          ×
        </button>
      </li>
    );
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (
      preferences.confirm_delete &&
      !window.confirm("Точно удалить этот конспект?")
    ) {
      return;
    }
    try {
      await api.delete(`/notes/${id}`);
      if (selectedNote?.id === id) closeViewer();
      loadNotes();
    } catch {
      alert("Ошибка удаления");
    }
  };

  const handleSave = async () => {
    if (!selectedNote) return;
    try {
      await api.patch(`/notes/${selectedNote.id}`, { text: selectedNote.text });
      setNotes(notes.map(n => n.id === selectedNote.id ? selectedNote : n));
      setIsEditing(false);
    } catch {
      alert("Ошибка сохранения");
    }
  };

  return (
    <div className="app-container">
      
<style>{`
  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: var(--brand-paper);
    color: var(--brand-text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    min-height: 100vh;
  }

  .app-container {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background: var(--bg-gradient);
    color: var(--brand-text);
  }

  .header {
    background: rgba(30, 41, 59, 0.95);
    border-bottom: 1px solid #334155;
    padding: 0 40px;
    height: 70px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 10;
    box-shadow: 0 4px 15px rgba(0,0,0,0.2);
  }

  .header-logo {
    font-size: 22px;
    font-weight: 800;
    color: #a5b4fc;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .main-content {
    max-width: 800px;
    width: 100%;
    margin: 40px auto;
    padding: 0 20px;
  }

  .dropzone {
    border: 2px dashed #64748b;
    border-radius: 16px;
    padding: 40px;
    text-align: center;
    cursor: pointer;
    background: #1e293b;
    transition: 0.3s;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 160px;
    box-shadow: 0 5px 20px rgba(0,0,0,0.15);
  }

  .dropzone:hover,
  .dropzone.active {
    border-color: #818cf8;
    background: #263653;
    transform: translateY(-2px);
  }

  .dropzone-text {
    font-size: 16px;
    color: #cbd5e1;
    margin: 10px 0 0;
    font-weight: 500;
  }

  .files-title {
    margin: 40px 0 20px;
    font-size: 20px;
    font-weight: 700;
    color: #f8fafc;
  }

  .file-list {
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .file-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #1e293b;
    padding: 16px 20px;
    border: 1px solid #334155;
    border-radius: 12px;
    transition: 0.2s;
    box-shadow: 0 3px 10px rgba(0,0,0,0.15);
  }

  .file-item:hover {
    transform: translateY(-2px);
    border-color: #64748b;
  }

  .file-item.clickable {
    cursor: pointer;
  }

  .file-info {
    display: flex;
    align-items: center;
    gap: 15px;
    font-weight: 600;
    font-size: 15px;
    color: #f1f5f9;
  }

  .status-badge {
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 20px;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  .status-done {
    background: rgba(117, 70, 216, 0.16);
    color: var(--brand-lavender);
  }

  .status-pending {
    background: #713f12;
    color: #fde68a;
  }

  .btn-icon {
    background: transparent;
    border: none;
    cursor: pointer;
    font-size: 18px;
    padding: 8px;
    border-radius: 8px;
    transition: 0.2s;
  }

  .btn-icon:hover {
    background: #7f1d1d;
  }

  .btn-primary {
    background: #6366f1;
    color: white;
    border: none;
    padding: 11px 20px;
    border-radius: 8px;
    font-weight: 600;
    cursor: pointer;
    transition: 0.2s;
  }

  .btn-primary:hover {
    background: #818cf8;
  }

  .btn-secondary {
    background: #334155;
    color: #f8fafc;
    border: 1px solid #475569;
    padding: 10px 20px;
    border-radius: 8px;
    font-weight: 600;
    cursor: pointer;
    transition: 0.2s;
  }

  .btn-secondary:hover {
    background: #475569;
  }

  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.8);
    backdrop-filter: blur(8px);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 50;
    padding: 20px;
  }

  .modal-content {
    background: #1e293b;
    color: #f8fafc;
    padding: 24px;
    border: 1px solid #475569;
    border-radius: 20px;
    width: 100%;
    max-width: 800px;
    box-shadow: 0 25px 50px rgba(0,0,0,0.4);
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-height: 90vh;
    animation: modalIn 0.3s ease;
  }

  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.95) translateY(10px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }

  .modal-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }

  .modal-header-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    flex-shrink: 1;
  }

  .faq-header-button {
    display: grid;
    width: 38px;
    height: 38px;
    flex: 0 0 auto;
    place-items: center;
    color: #f8fafc;
    background: #334155;
    border: 1px solid #475569;
    border-radius: 8px;
    cursor: pointer;
  }

  .faq-header-button:hover {
    background: #475569;
  }

  .modal-title {
    flex: 1 1 180px;
    min-width: 0;
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    color: #f8fafc;
    overflow-wrap: anywhere;
  }

  .modal-textarea {
    width: 100%;
    height: 400px;
    padding: 16px;
    border-radius: 12px;
    border: 1px solid #475569;
    font-family: 'Fira Code', monospace;
    font-size: 14px;
    line-height: 1.7;
    resize: vertical;
    background: #0f172a;
    color: #f8fafc;
    transition: 0.2s;
  }

  .modal-textarea:focus {
    outline: none;
    border-color: #818cf8;
    box-shadow: 0 0 0 4px rgba(129,140,248,0.15);
  }

  .modal-textarea.readonly {
    background: #111827;
    color: #cbd5e1;
    cursor: default;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .spinner {
    border: 3px solid #334155;
    border-top: 3px solid #818cf8;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    100% { transform: rotate(360deg); }
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  .skeleton {
    background: #334155;
    height: 65px;
    border-radius: 12px;
    margin-bottom: 12px;
    animation: pulse 1.5s infinite ease-in-out;
  }

  @media (max-width: 600px) {
    .header {
      padding: 0 16px;
    }

    .header-logo {
      font-size: 18px;
    }

    .header-actions {
      gap: 8px;
    }

    .header-actions .btn-secondary {
      padding: 8px 10px;
      font-size: 12px;
    }

    .main-content {
      margin: 24px auto;
    }

    .dropzone {
      padding: 25px 15px;
    }

    .modal-content {
      padding: 16px;
    }

    .modal-textarea {
      height: 50vh;
    }
  }
`}</style>


      <header className="header">
        <a className="header-logo" href="/" aria-label="Конспектолог — главная">
          <span className="brand-mark" aria-hidden="true">
            <BookOpen size={20} />
          </span>
          <span>Конспектолог</span>
        </a>
        <nav className="header-actions" aria-label="Основная навигация">
          <button
            type="button"
            className={`nav-link${activeSection === "notes" ? " is-active" : ""}`}
            onClick={() => setActiveSection("notes")}
            aria-current={activeSection === "notes" ? "page" : undefined}
          >
            Конспекты
          </button>
          <button
            type="button"
            className={`nav-link${activeSection === "subjects" ? " is-active" : ""}`}
            onClick={() => setActiveSection("subjects")}
            aria-current={activeSection === "subjects" ? "page" : undefined}
          >
            Предметы
          </button>
          <button type="button" onClick={() => setShowFaq(true)} className="btn-secondary">
            <CircleHelp size={17} aria-hidden="true" /> Помощь
          </button>
          <button
            type="button"
            onClick={openAccount}
            className="btn-secondary btn-account"
          >
            <UserRound size={17} aria-hidden="true" />
            <span>Личный кабинет</span>
          </button>
        </nav>
      </header>

      <main className="main-content">
        <section className="workspace-intro">
          <p className="workspace-kicker">ВАШЕ УЧЕБНОЕ ПРОСТРАНСТВО</p>
          <h1>{activeSection === "notes" ? "Ваши конспекты" : "Предметы"}</h1>
          <p>
            {activeSection === "notes"
              ? "Загружайте записи, распознавайте текст и сохраняйте важные пометки."
              : "Соберите конспекты по предметам и быстро находите нужное."}
          </p>
        </section>

        {activeSection === "notes" ? (
          <>
            <section className="upload-card" aria-label="Загрузка конспекта">
              <div className="upload-card-heading">
                <div>
                  <p className="section-kicker">НОВАЯ ЗАПИСЬ</p>
                  <h2>Добавить конспект</h2>
                  <p className="muted-copy">
                    Поддерживаются изображения JPG, PNG, WEBP и документы PDF.
                  </p>
                </div>
                <label className="subject-control">
                  <span>Сохранить в предмет</span>
                  <select
                    value={selectedUploadSubject}
                    onChange={(event) =>
                      setSelectedUploadSubject(event.target.value)
                    }
                    disabled={subjectsLoading || loading}
                  >
                    <option value={DEFAULT_SUBJECT}>{DEFAULT_SUBJECT}</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.name}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div
                {...getRootProps()}
                className={`dropzone${isDragActive ? " active" : ""}`}
              >
                <input {...getInputProps()} />
                <span className="upload-icon" aria-hidden="true">
                  <Plus size={25} />
                </span>
                {loading ? (
                  <>
                    <div className="spinner" />
                    <p className="dropzone-text">Загружаем конспект…</p>
                  </>
                ) : (
                  <>
                    <p className="dropzone-text">
                      {isDragActive
                        ? "Отпустите файл, чтобы загрузить"
                        : "Перетащите файл сюда"}
                    </p>
                    <p className="dropzone-hint">
                      или нажмите, чтобы выбрать на устройстве
                    </p>
                  </>
                )}
              </div>
            </section>

            <section className="notes-section" aria-labelledby="notes-list">
              <div className="section-heading">
                <div>
                  <p className="section-kicker">БИБЛИОТЕКА</p>
                  <h2 className="files-title" id="notes-list" ref={notesHeadingRef}>
                    История конспектов
                  </h2>
                </div>
                <span className="count-pill">
                  {isInitialLoading ? "…" : `${notes.length} записей`}
                </span>
              </div>

              {subjectError && (
                <p className="inline-error" role="alert">
                  {subjectError}
                </p>
              )}
              {isInitialLoading ? (
                <div className="loading-list" aria-label="Загрузка конспектов">
                  <div className="skeleton" />
                  <div className="skeleton" />
                  <div className="skeleton" />
                </div>
              ) : notes.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-state-icon" aria-hidden="true">
                    <BookOpen size={25} />
                  </span>
                  <h3>Здесь пока пусто</h3>
                  <p>Добавьте первый конспект — он появится в этой библиотеке.</p>
                </div>
              ) : (
                <>
                  <ul
                    className={`file-list notes-view-${preferences.notes_view} notes-density-${preferences.card_density}`}
                  >
                    {displayedNotes.map(renderNote)}
                  </ul>
                  {displayedNotes.length < sortedNotes.length && (
                    <button
                      type="button"
                      className="notes-load-more"
                      onClick={() =>
                        setVisibleNoteCount((count) =>
                          count + preferences.notes_per_page,
                        )
                      }
                    >
                      Показать ещё{" "}
                      {Math.min(
                        preferences.notes_per_page,
                        sortedNotes.length - displayedNotes.length,
                      )}
                    </button>
                  )}
                </>
              )}
            </section>
          </>
        ) : (
          <section className="subjects-workspace" aria-labelledby="subjects-title">
            <form className="subject-form" onSubmit={handleCreateSubject}>
              <label htmlFor="new-subject-name">
                <span className="section-kicker">НОВЫЙ РАЗДЕЛ</span>
                <span className="subject-form-title">Создать предмет</span>
              </label>
              <input
                id="new-subject-name"
                value={subjectName}
                onChange={(event) => setSubjectName(event.target.value)}
                placeholder="Например, История"
                maxLength={80}
                required
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={isCreatingSubject}
              >
                <Plus size={17} aria-hidden="true" />
                {isCreatingSubject ? "Создаём…" : "Добавить предмет"}
              </button>
            </form>

            {subjectError && (
              <p className="inline-error" role="alert">
                {subjectError}
              </p>
            )}

            <div className="section-heading subjects-heading">
              <div>
                <p className="section-kicker">ВАШИ КОЛЛЕКЦИИ</p>
                <h2 id="subjects-title">Все предметы</h2>
              </div>
              <span className="count-pill">{subjects.length} предметов</span>
            </div>

            {subjectsLoading ? (
              <div className="loading-list" aria-label="Загрузка предметов">
                <div className="skeleton" />
              </div>
            ) : subjects.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon" aria-hidden="true">
                  <BookOpen size={25} />
                </span>
                <h3>Создайте первый предмет</h3>
                <p>После этого можно будет распределять по нему загруженные записи.</p>
              </div>
            ) : (
              <div className="subject-grid">
                {subjects.map((subject) => {
                  const count = notes.filter(
                    (note) => note.subject === subject.name,
                  ).length;
                  return (
                    <button
                      type="button"
                      key={subject.id}
                      className={`subject-card${
                        selectedSubject?.id === subject.id ? " is-active" : ""
                      }`}
                      onClick={() => {
                        setSelectedSubject(subject);
                        setShowSubjectCandidates(false);
                      }}
                      aria-pressed={selectedSubject?.id === subject.id}
                    >
                      <span className="subject-card-icon" aria-hidden="true">
                        <BookOpen size={20} />
                      </span>
                      <span className="subject-card-copy">
                        <strong>{subject.name}</strong>
                        <small>
                          {count} {count === 1 ? "конспект" : "конспектов"}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedSubject && (
              <section className="subject-detail" aria-labelledby="selected-subject-title">
                <div className="section-heading">
                  <div>
                    <p className="section-kicker">ПОДБОРКА</p>
                    <h2 id="selected-subject-title">{selectedSubject.name}</h2>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      setShowSubjectCandidates((shown) => !shown)
                    }
                  >
                    {showSubjectCandidates
                      ? "Скрыть список"
                      : "Добавить конспект"}
                  </button>
                </div>
                {showSubjectCandidates && (
                  <ul className="candidate-list">
                    {notes.filter(
                      (note) => note.subject !== selectedSubject.name,
                    ).length === 0 ? (
                      <li className="candidate-empty">
                        Все конспекты уже находятся в этом предмете.
                      </li>
                    ) : (
                      notes
                        .filter(
                          (note) => note.subject !== selectedSubject.name,
                        )
                        .map((note) => (
                          <li key={note.id}>
                            <span>{note.filename}</span>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() =>
                                void handleAssignSubject(
                                  note,
                                  selectedSubject.name,
                                )
                              }
                            >
                              Переместить сюда
                            </button>
                          </li>
                        ))
                    )}
                  </ul>
                )}
                <h3 className="files-title">Конспекты по предмету</h3>
                {notes.filter(
                  (note) => note.subject === selectedSubject.name,
                ).length === 0 ? (
                  <p className="muted-copy">
                    Пока нет конспектов. Добавьте существующие или выберите этот
                    предмет при загрузке нового.
                  </p>
                ) : (
                  <ul className="file-list">
                    {notes
                      .filter(
                        (note) => note.subject === selectedSubject.name,
                      )
                      .map(renderNote)}
                  </ul>
                )}
              </section>
            )}
          </section>
        )}
      </main>

      <footer className="app-footer">
        <span className="footer-brand">Конспектолог</span>
        <span>Ваши записи, собранные в одном месте.</span>
      </footer>

      {selectedNote && !selectedNote.filename.toLowerCase().endsWith(".pdf") && !showOcrEditor && (
        <DocumentEditor
          note={selectedNote}
          api={api}
          onClose={closeViewer}
          onOpenFaq={() => setShowFaq(true)}
          onReturnToOcr={() => setShowOcrEditor(true)}
        />
      )}

      {selectedNote && (selectedNote.filename.toLowerCase().endsWith(".pdf") || showOcrEditor) && (
        <div className="modal-overlay" onClick={closeViewer}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{selectedNote.filename}</h2>
              <div className="modal-header-actions">
                {!selectedNote.filename.toLowerCase().endsWith(".pdf") && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowImagePreview(true)}
                      className="btn-secondary"
                    >
                      Предпросмотр изображения
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOcrEditor(false)}
                      className="btn-secondary"
                    >
                      Редактировать изображение
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="faq-header-button"
                  onClick={() => setShowFaq(true)}
                  aria-label="Открыть помощь"
                  title="Помощь"
                >
                  <CircleHelp size={19} aria-hidden="true" />
                </button>
                <button onClick={closeViewer} style={{ background: '#334155', border: 'none', borderRadius: '50%', width: 32, height: 32, fontSize: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f8fafc' }}>×</button>
              </div>
            </div>
            {selectedNote.filename.toLowerCase().endsWith(".pdf") ? (
              selectedPdfUrl ? (
                <iframe
                  src={selectedPdfUrl}
                  title={selectedNote.filename}
                  style={{ width: "100%", height: "70vh", border: "1px solid #475569", borderRadius: 10, background: "white" }}
                />
              ) : (
                <div style={{ minHeight: 300, display: "grid", placeItems: "center", color: "var(--text-muted)" }}>
                  <div className="spinner" />
                </div>
              )
            ) : (
              <textarea readOnly={!isEditing} value={selectedNote.text || ""} onChange={(e) => setSelectedNote({ ...selectedNote, text: e.target.value })} className={`modal-textarea ${!isEditing ? 'readonly' : ''}`} />
            )}
            <div className="modal-actions">
              {!selectedNote.filename.toLowerCase().endsWith(".pdf") && (
                isEditing ? (
                  <button onClick={handleSave} className="btn-primary">💾 Сохранить изменения</button>
                ) : (
                  <button onClick={() => setIsEditing(true)} className="btn-secondary">✏️ Редактировать</button>
                )
              )}
              <button onClick={closeViewer} className="btn-secondary">Закрыть</button>
            </div>
          </div>
        </div>
      )}

      {selectedNote &&
        showImagePreview &&
        !selectedNote.filename.toLowerCase().endsWith(".pdf") && (
          <ImagePreview
            note={selectedNote}
            api={api}
            onClose={() => setShowImagePreview(false)}
          />
        )}

      {showFaq && <FAQ onClose={() => setShowFaq(false)} />}
      {showAccount && (
        <AccountDashboard
          email={profile?.email ?? userEmail}
          username={profile?.username ?? null}
          isProfileLoading={isProfileLoading}
          profileLoadError={profileLoadError}
          onSaveProfile={handleSaveProfile}
          notes={notes}
          isNotesLoading={isInitialLoading}
          annotationCount={annotationCount}
          isAnnotationStatsLoading={isAnnotationStatsLoading}
          annotationStatsError={annotationStatsError}
          onClose={() => setShowAccount(false)}
          onOpenNotes={openNotesFromAccount}
          onOpenFaq={() => {
            setShowAccount(false);
            setShowFaq(true);
          }}
          onRetryAnnotations={retryAnnotationStats}
          confirmLogout={preferences.confirm_logout}
          onLogout={() => {
            setShowAccount(false);
            logout();
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<MainPage />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </BrowserRouter>
      </PreferencesProvider>
    </AuthProvider>
  );
}
