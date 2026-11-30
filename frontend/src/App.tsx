import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { CircleHelp } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import Login from "./Login";
import FAQ from "./components/FAQ";
import DocumentEditor from "./components/editor/DocumentEditor";
import type { Note, Subject } from "./components/editor/editor.types";

const API = "http://localhost:8000/api";

interface Profile {
  id: number;
  email: string;
  nickname: string;
}

interface Statistics {
  notes_total: number;
  notes_done: number;
  notes_errors: number;
  pdf_total: number;
  subjects_total: number;
}

function MainPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileEmail, setProfileEmail] = useState("");
  const [profileNickname, setProfileNickname] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [savingProfileField, setSavingProfileField] = useState<"email" | "nickname" | null>(null);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [statisticsError, setStatisticsError] = useState("");
  const [statisticsLoading, setStatisticsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"notes" | "subjects" | "profile" | "statistics">("notes");
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [showSubjectCandidates, setShowSubjectCandidates] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showOcrEditor, setShowOcrEditor] = useState(false);
  const [showFaq, setShowFaq] = useState(false);
  const [selectedPdfUrl, setSelectedPdfUrl] = useState<string | null>(null);
  const { token, logout } = useAuth();
  const navigate = useNavigate();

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
    api.get<Subject[]>("/subjects")
      .then((res) => setSubjects(res.data))
      .catch(() => logout());
  }, [api, logout]);

  const loadProfile = useCallback(() => {
    setProfileError("");
    api.get<Profile>("/profile")
      .then(({ data }) => {
        setProfile(data);
        setProfileEmail(data.email);
        setProfileNickname(data.nickname);
      })
      .catch(() => setProfileError("Не удалось загрузить профиль"));
  }, [api]);

  const loadStatistics = useCallback(() => {
    setStatisticsLoading(true);
    setStatisticsError("");
    api.get<Statistics>("/stats")
      .then(({ data }) => setStatistics(data))
      .catch((error: any) => {
        setStatisticsError(error.response?.data?.detail || "Не удалось загрузить статистику");
      })
      .finally(() => setStatisticsLoading(false));
  }, [api]);

  const handleProfileSave = async (field: "email" | "nickname") => {
    setProfileError("");
    setProfileMessage("");
    setSavingProfileField(field);
    try {
      const value = field === "email" ? profileEmail : profileNickname;
      const { data } = await api.patch<Profile>("/profile", { [field]: value });
      setProfile(data);
      setProfileEmail(data.email);
      setProfileNickname(data.nickname);
      setProfileMessage(field === "email" ? "Email успешно изменён" : "Ник успешно изменён");
    } catch (error: any) {
      setProfileError(error.response?.data?.detail || "Не удалось сохранить изменения");
    } finally {
      setSavingProfileField(null);
    }
  };

  useEffect(() => {
    if (!token) navigate("/login");
    else {
      loadNotes();
      loadSubjects();
      loadProfile();
      loadStatistics();
    }
  }, [token, navigate, loadNotes, loadSubjects, loadProfile, loadStatistics]);

  const handleCreateSubject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = subjectName.trim();
    if (!name) return;
    try {
      const response = await api.post<Subject>("/subjects", { name });
      setSubjects((current) => [...current, response.data].sort((a, b) => a.name.localeCompare(b.name, "ru")));
      setSelectedSubject(response.data);
      setSubjectName("");
    } catch (error: any) {
      alert(error.response?.data?.detail || "Не удалось создать предмет");
    }
  };

  const handleAssignSubject = async (note: Note, subject: string) => {
    try {
      const response = await api.patch<Note>(`/notes/${note.id}/subject`, { subject });
      setNotes((current) => current.map((item) => item.id === note.id ? response.data : item));
      setSelectedNote((current) => current?.id === note.id ? response.data : current);
    } catch (error: any) {
      alert(error.response?.data?.detail || "Не удалось изменить предмет конспекта");
    }
  };

  const closeViewer = () => {
    if (selectedPdfUrl) URL.revokeObjectURL(selectedPdfUrl);
    setSelectedPdfUrl(null);
    setSelectedNote(null);
    setIsEditing(false);
    setShowOcrEditor(false);
  };

  const handleOpenNote = async (note: Note) => {
    const isPdf = note.filename.toLowerCase().endsWith(".pdf");
    setIsEditing(false);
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
      } catch (error) {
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

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Точно удалить этот конспект?")) return;
    try {
      await api.delete(`/notes/${id}`);
      if (selectedNote?.id === id) closeViewer();
      loadNotes();
    } catch (error) {
      alert("Ошибка удаления");
    }
  };

  const handleSave = async () => {
    if (!selectedNote) return;
    try {
      await api.patch(`/notes/${selectedNote.id}`, { text: selectedNote.text });
      setNotes(notes.map(n => n.id === selectedNote.id ? selectedNote : n));
      setIsEditing(false);
    } catch (error) {
      alert("Ошибка сохранения");
    }
  };

  const renderNote = (note: Note) => {
    const isPdf = note.filename.toLowerCase().endsWith(".pdf");
    return (
      <li key={note.id} onClick={() => handleOpenNote(note)} className="file-item clickable">
        <div className="file-info">
          <span>{isPdf ? "📄" : "📝"} {note.filename}</span>
          <span className={`status-badge ${isPdf || note.status === "done" ? "status-done" : "status-pending"}`}>
            {isPdf ? "PDF" : note.status === "done" ? "Готово" : "Ошибка OCR"}
          </span>
          <select
            className="note-subject-select"
            aria-label={`Предмет для конспекта ${note.filename}`}
            value={note.subject || "Без предмета"}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => {
              event.stopPropagation();
              void handleAssignSubject(note, event.target.value);
            }}
          >
            <option value="Без предмета">Без предмета</option>
            {subjects.map((subject) => <option key={subject.id} value={subject.name}>{subject.name}</option>)}
          </select>
        </div>
        <button onClick={(event) => handleDelete(note.id, event)} className="btn-icon" title="Удалить">🗑️</button>
      </li>
    );
  };

  return (
    <div className="app-container">
      
<style>{`
  :root {
    --primary: #818cf8;
    --primary-hover: #6366f1;
    --bg-gradient: linear-gradient(135deg, #0f172a 0%, #111827 100%);
    --card-bg: #1e293b;
    --text-main: #f1f5f9;
    --text-muted: #cbd5e1;
    --border-color: #334155;
    --danger: #f87171;
    --success: #34d399;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: #0f172a;
    color: var(--text-main);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    min-height: 100vh;
  }

  .app-container {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background: var(--bg-gradient);
    color: var(--text-main);
  }

  .header {
    background: #1D2A40;
    border-bottom: 0;
    padding: 0 40px;
    height: 70px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 10;
    box-shadow: none;
  }

  .header-logo {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .header-logo img {
    display: block;
    width: auto;
    height: 70px;
    max-width: min(240px, 37vw);
    object-fit: contain;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .subject-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
    margin: 20px 0 28px;
  }

  .profile-grid,
  .statistics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
    margin: 20px 0;
  }

  .profile-card,
  .statistics-card {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 12px;
    padding: 20px;
  }

  .profile-card h3,
  .statistics-card h3 {
    margin: 0 0 12px;
  }

  .profile-field {
    display: grid;
    gap: 8px;
    margin: 16px 0;
  }

  .profile-field input {
    width: 100%;
    min-width: 0;
    border: 1px solid #475569;
    border-radius: 8px;
    background: #0f172a;
    color: #f8fafc;
    padding: 10px 12px;
    font: inherit;
  }

  .profile-id {
    color: #cbd5e1;
    overflow-wrap: anywhere;
  }

  .statistics-value {
    display: block;
    color: #a5b4fc;
    font-size: 30px;
    font-weight: 700;
  }

  .subject-card {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 12px;
    padding: 16px;
    color: #f1f5f9;
    text-align: left;
    cursor: pointer;
    transition: 0.2s;
  }

  .subject-card:hover,
  .subject-card.active {
    border-color: #818cf8;
    background: #263653;
  }

  .subject-card-count {
    display: block;
    margin-top: 6px;
    color: #cbd5e1;
    font-size: 13px;
  }

  .subject-form {
    display: flex;
    gap: 10px;
    margin-top: 20px;
  }

  .subject-input,
  .note-subject-select {
    border: 1px solid #475569;
    border-radius: 8px;
    background: #0f172a;
    color: #f8fafc;
    padding: 9px 12px;
    font: inherit;
  }

  .subject-input {
    min-width: 0;
    flex: 1;
  }

  .note-subject-select {
    max-width: 180px;
    padding: 6px 8px;
    font-size: 13px;
  }

  .subject-section {
    margin-top: 28px;
  }

  .btn-logout {
    background: #334155;
    color: #f8fafc;
    border: 1px solid #475569;
    padding: 9px 18px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    transition: 0.2s;
  }

  .btn-logout:hover {
    background: #475569;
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

  .file-info span {
    color: #f1f5f9 !important;
  }

  .status-badge {
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 20px;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  .status-done {
    background: #064e3b;
    color: #6ee7b7;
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
      height: auto;
      min-height: 70px;
      gap: 8px;
    }

    .header-logo {
      height: 42px;
      max-width: min(200px, 34vw);
    }

    .header-logo img {
      height: 42px;
      max-width: min(200px, 34vw);
    -    background: #1D2A41;
    +    background: #1e213d;    }

    .header-actions {
      gap: 8px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .header-actions .btn-primary,
    .header-actions .btn-secondary {
      padding: 8px 10px;
      font-size: 12px;
    }

    .header-actions .btn-secondary,
    .header-actions .btn-logout {
      padding: 8px 10px;
      font-size: 12px;
    }

    .main-content {
      margin: 24px auto;
    }

    .dropzone {
      padding: 25px 15px;
    }

    .subject-form {
      flex-direction: column;
    }

    .file-info {
      flex-wrap: wrap;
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
        <div className="header-logo">
          <img src="/logo.svg" alt="Конспектолог" />
        </div>
        <nav className="header-actions" aria-label="Основная навигация">
          <button
            type="button"
            onClick={() => setActiveTab("notes")}
            className={activeTab === "notes" ? "btn-primary" : "btn-secondary"}
            aria-current={activeTab === "notes" ? "page" : undefined}
          >
            Конспекты
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("subjects")}
            className={activeTab === "subjects" ? "btn-primary" : "btn-secondary"}
            aria-current={activeTab === "subjects" ? "page" : undefined}
          >
            Предметы
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={activeTab === "profile" ? "btn-primary" : "btn-secondary"}
            aria-current={activeTab === "profile" ? "page" : undefined}
          >
            Профиль
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("statistics")}
            className={activeTab === "statistics" ? "btn-primary" : "btn-secondary"}
            aria-current={activeTab === "statistics" ? "page" : undefined}
          >
            Статистика
          </button>
          <button type="button" onClick={() => setShowFaq(true)} className="btn-secondary">
            <CircleHelp size={17} aria-hidden="true" /> Помощь
          </button>
          <button onClick={logout} className="btn-logout">Выйти</button>
        </nav>
      </header>

      <main className="main-content">
        {activeTab === "notes" ? (
          <>
        <div {...getRootProps()} className={`dropzone ${isDragActive ? 'active' : ''}`}>
          <input {...getInputProps()} />
          {loading ? (
            <><div className="spinner"></div><p className="dropzone-text" style={{ color: 'var(--primary)' }}>Загружаем файл...</p></>
          ) : (
            <><div style={{ fontSize: 45, marginBottom: 10 }}>✨</div><p className="dropzone-text">{isDragActive ? "Отпускайте, я готов!" : "Перетащите PDF или картинку сюда"}</p><p style={{ fontSize: 13, color: '#94a3b8', marginTop: 5 }}>или нажмите для выбора файла</p></>
          )}
        </div>

        <h3 className="files-title">История загрузок</h3>

        {isInitialLoading ? (
          <div><div className="skeleton"></div><div className="skeleton"></div><div className="skeleton"></div></div>
        ) : notes.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: 40, marginBottom: 10 }}>📭</div>
            <p>Здесь пока пусто. Загрузите свой первый конспект!</p>
          </div>
        ) : (
          <ul className="file-list">
            {notes.map(renderNote)}
          </ul>
        )}
          </>
        ) : activeTab === "subjects" ? (
          <section aria-labelledby="subjects-title">
            <h2 id="subjects-title">Предметы</h2>
            <form className="subject-form" onSubmit={handleCreateSubject}>
              <input
                className="subject-input"
                value={subjectName}
                onChange={(event) => setSubjectName(event.target.value)}
                placeholder="Название нового предмета"
                maxLength={80}
                aria-label="Название нового предмета"
              />
              <button type="submit" className="btn-primary">Добавить предмет</button>
            </form>

            {subjects.length === 0 ? (
              <p style={{ marginTop: 20, color: "var(--text-muted)" }}>Создайте предмет, чтобы собирать в нём конспекты.</p>
            ) : (
              <div className="subject-grid">
                {subjects.map((subject) => {
                  const count = notes.filter((note) => note.subject === subject.name).length;
                  return (
                    <button
                      type="button"
                      key={subject.id}
                      className={`subject-card ${selectedSubject?.id === subject.id ? "active" : ""}`}
                      onClick={() => {
                        setSelectedSubject(subject);
                        setShowSubjectCandidates(false);
                      }}
                    >
                      <strong>{subject.name}</strong>
                      <span className="subject-card-count">{count} конспектов</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedSubject && (
              <section className="subject-section" aria-labelledby="selected-subject-title">
                <div className="modal-header">
                  <h3 id="selected-subject-title" className="files-title">{selectedSubject.name}</h3>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setShowSubjectCandidates((shown) => !shown)}
                  >
                    {showSubjectCandidates ? "Скрыть список" : "Добавить конспект"}
                  </button>
                </div>
                {showSubjectCandidates && (
                  <ul className="file-list">
                    {notes.filter((note) => note.subject !== selectedSubject.name).length === 0 ? (
                      <li style={{ color: "var(--text-muted)" }}>Нет других конспектов для добавления.</li>
                    ) : notes.filter((note) => note.subject !== selectedSubject.name).map((note) => (
                      <li key={note.id} className="file-item">
                        <div className="file-info"><span>📝 {note.filename}</span></div>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => void handleAssignSubject(note, selectedSubject.name)}
                        >
                          Переместить сюда
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <h3 className="files-title">Конспекты по предмету</h3>
                {notes.filter((note) => note.subject === selectedSubject.name).length === 0 ? (
                  <p style={{ color: "var(--text-muted)" }}>В этом предмете пока нет конспектов.</p>
                ) : (
                  <ul className="file-list">
                    {notes.filter((note) => note.subject === selectedSubject.name).map(renderNote)}
                  </ul>
                )}
              </section>
            )}
          </section>
        ) : activeTab === "profile" ? (
              <section aria-labelledby="profile-title">
                <h2 id="profile-title">Личный кабинет</h2>
                {profile ? (
                  <>
                    <div className="profile-grid">
                      <div className="profile-card">
                        <h3>Данные аккаунта</h3>
                        <p className="profile-id">Уникальный ID: <strong>{profile.id}</strong></p>
                        <p className="profile-id">Текущий ник: <strong>{profile.nickname}</strong></p>
                        <p className="profile-id">Текущий email: <strong>{profile.email}</strong></p>
                      </div>
                      <div className="profile-card">
                        <h3>Изменить ник</h3>
                        <form onSubmit={(event) => { event.preventDefault(); void handleProfileSave("nickname"); }}>
                          <label className="profile-field">
                            Новый ник
                            <input
                              value={profileNickname}
                              onChange={(event) => setProfileNickname(event.target.value)}
                              minLength={2}
                              maxLength={32}
                              required
                            />
                          </label>
                          <button type="submit" className="btn-primary" disabled={savingProfileField !== null}>
                            {savingProfileField === "nickname" ? "Сохраняем..." : "Сменить ник"}
                          </button>
                        </form>
                      </div>
                      <div className="profile-card">
                        <h3>Изменить email</h3>
                        <form onSubmit={(event) => { event.preventDefault(); void handleProfileSave("email"); }}>
                          <label className="profile-field">
                            Новый email
                            <input
                              type="email"
                              value={profileEmail}
                              onChange={(event) => setProfileEmail(event.target.value)}
                              required
                            />
                          </label>
                          <button type="submit" className="btn-primary" disabled={savingProfileField !== null}>
                            {savingProfileField === "email" ? "Сохраняем..." : "Сменить email"}
                          </button>
                        </form>
                      </div>
                    </div>
                    {profileError && <p role="alert" style={{ color: "var(--danger)" }}>{profileError}</p>}
                    {profileMessage && <p role="status" style={{ color: "var(--success)" }}>{profileMessage}</p>}
                  </>
                ) : profileError ? (
                  <>
                    <p role="alert" style={{ color: "var(--danger)" }}>{profileError}</p>
                    <button type="button" className="btn-secondary" onClick={loadProfile}>Повторить загрузку</button>
                  </>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>Загружаем профиль...</p>
                )}
              </section>
            ) : (
              <section aria-labelledby="statistics-title">
                <div className="modal-header">
                  <h2 id="statistics-title">Статистика</h2>
                  <button type="button" className="btn-secondary" onClick={loadStatistics} disabled={statisticsLoading}>
                    {statisticsLoading ? "Обновляем..." : "Обновить"}
                  </button>
                </div>
                {statisticsError && <p role="alert" style={{ color: "var(--danger)" }}>{statisticsError}</p>}
                {statistics ? (
                  <div className="statistics-grid">
                    <div className="statistics-card"><h3>Всего конспектов</h3><span className="statistics-value">{statistics.notes_total}</span></div>
                    <div className="statistics-card"><h3>Распознано</h3><span className="statistics-value">{statistics.notes_done}</span></div>
                    <div className="statistics-card"><h3>PDF-файлов</h3><span className="statistics-value">{statistics.pdf_total}</span></div>
                    <div className="statistics-card"><h3>Ошибки распознавания</h3><span className="statistics-value">{statistics.notes_errors}</span></div>
                    <div className="statistics-card"><h3>Предметы</h3><span className="statistics-value">{statistics.subjects_total}</span></div>
                  </div>
                ) : !statisticsError ? (
                  <p style={{ color: "var(--text-muted)" }}>Загружаем статистику...</p>
                ) : null}
              </section>
        )}
      </main>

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
                  <button
                    type="button"
                    onClick={() => setShowOcrEditor(false)}
                    className="btn-secondary"
                  >
                    Редактировать изображение
                  </button>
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

      {showFaq && <FAQ onClose={() => setShowFaq(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<MainPage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
