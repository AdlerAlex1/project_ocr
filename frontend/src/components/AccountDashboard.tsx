import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  BarChart3,
  BadgeCheck,
  BookOpen,
  CircleHelp,
  Clock3,
  FileText,
  Layers,
  LogOut,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import type { Note } from "./editor/editor.types";
import InterfaceSettingsPanel from "./InterfaceSettingsPanel";
import "./account.css";

interface AccountDashboardProps {
  email: string | null;
  username: string | null;
  isProfileLoading: boolean;
  profileLoadError: string | null;
  onSaveProfile: (email: string, username: string) => Promise<void>;
  notes: Note[];
  isNotesLoading: boolean;
  annotationCount: number | null;
  isAnnotationStatsLoading: boolean;
  annotationStatsError: string | null;
  onClose: () => void;
  onOpenNotes: () => void;
  onOpenFaq: () => void;
  onRetryAnnotations: () => void;
  confirmLogout: boolean;
  onLogout: () => void;
}

function formatCount(count: number): string {
  return count.toLocaleString("ru-RU");
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type DailyPeriod = 7 | 14 | 30;

interface DailyNoteStats {
  date: Date;
  total: number;
  recognized: number;
  errors: number;
  pdf: number;
}

export default function AccountDashboard({
  email,
  username,
  isProfileLoading,
  profileLoadError,
  onSaveProfile,
  notes,
  isNotesLoading,
  annotationCount,
  isAnnotationStatsLoading,
  annotationStatsError,
  onClose,
  onOpenNotes,
  onOpenFaq,
  onRetryAnnotations,
  confirmLogout,
  onLogout,
}: AccountDashboardProps) {
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [dailyPeriod, setDailyPeriod] = useState<DailyPeriod>(14);
  const [profileEmail, setProfileEmail] = useState(email ?? "");
  const [profileUsername, setProfileUsername] = useState(username ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState<string | null>(null);
  const [today] = useState(() => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  });
  const displayName = username || email?.split("@")[0] || "Пользователь";
  const initials = displayName.slice(0, 2).toLocaleUpperCase("ru-RU");
  const imageNotes = notes.filter(
    (note) => !note.filename.toLowerCase().endsWith(".pdf"),
  );
  const recognizedCount = imageNotes.filter(
    (note) => note.status === "done",
  ).length;
  const unrecognizedCount = imageNotes.filter(
    (note) => note.status !== "done",
  ).length;
  const notesWithoutDateCount = notes.filter((note) => {
    if (!note.created_at) return true;
    return Number.isNaN(new Date(note.created_at).getTime());
  }).length;
  const dailyNoteStats = useMemo(() => {
    const days: DailyNoteStats[] = Array.from(
      { length: dailyPeriod },
      (_, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() - dailyPeriod + index + 1);
        return { date, total: 0, recognized: 0, errors: 0, pdf: 0 };
      },
    );
    const statsByDate = new Map(
      days.map((day) => [getLocalDateKey(day.date), day]),
    );

    for (const note of notes) {
      if (!note.created_at) continue;
      const createdAt = new Date(note.created_at);
      if (Number.isNaN(createdAt.getTime())) continue;

      const stats = statsByDate.get(getLocalDateKey(createdAt));
      if (!stats) continue;

      stats.total += 1;
      if (note.filename.toLowerCase().endsWith(".pdf")) stats.pdf += 1;
      else if (note.status === "done") stats.recognized += 1;
      else if (note.status === "error") stats.errors += 1;
    }

    return days.reverse();
  }, [dailyPeriod, notes, today]);
  const maxDailyNoteCount = Math.max(
    1,
    ...dailyNoteStats.map((stats) => stats.total),
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirmingLogout) setConfirmingLogout(false);
      else onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmingLogout, onClose]);

  useEffect(() => {
    setProfileEmail(email ?? "");
    setProfileUsername(username ?? "");
  }, [email, username]);

  const noteCount = (count: number) =>
    isNotesLoading ? "…" : formatCount(count);

  const handleProfileSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const nextEmail = profileEmail.trim();
    const nextUsername = profileUsername.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(nextUsername)) {
      setProfileSaveError(
        "Username: от 3 до 20 символов — латинские буквы, цифры и подчёркивание.",
      );
      setProfileSaveSuccess(null);
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveError(null);
    setProfileSaveSuccess(null);
    try {
      await onSaveProfile(nextEmail, nextUsername);
      setProfileEmail(nextEmail);
      setProfileUsername(nextUsername);
      setProfileSaveSuccess("Изменения профиля сохранены.");
    } catch (error: unknown) {
      setProfileSaveError(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить изменения профиля.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div
      className="account-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !confirmingLogout) {
          onClose();
        }
      }}
    >
      <section
        className="account-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-header">
          <div className="account-identity">
            <div className="account-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="account-greeting">
              <p className="account-eyebrow">КОНСПЕКТОЛОГ · ЛИЧНЫЙ КАБИНЕТ</p>
              <h1 id="account-title">Добро пожаловать, {displayName}!</h1>
              <p>{email ?? "Пользователь"}</p>
            </div>
          </div>
          <button
            type="button"
            className="account-close"
            onClick={onClose}
            aria-label="Закрыть личный кабинет"
            title="Закрыть"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="account-content">
          <section className="account-section" id="account-statistics">
            <div className="account-section-heading">
              <div>
                <h2>Моя статистика</h2>
                <p>
                  Сводка по данным этого аккаунта. PDF не учитываются в
                  статистике распознавания.
                </p>
              </div>
              <BarChart3 size={22} aria-hidden="true" />
            </div>

            <div className="account-stats-grid">
              <article className="account-stat-card">
                <span className="account-stat-icon">
                  <FileText size={19} aria-hidden="true" />
                </span>
                <span className="account-stat-label">Всего конспектов</span>
                <strong className="account-stat-value">
                  {noteCount(notes.length)}
                </strong>
              </article>
              <article className="account-stat-card">
                <span className="account-stat-icon account-stat-icon-success">
                  <BadgeCheck size={19} aria-hidden="true" />
                </span>
                <span className="account-stat-label">Распознано</span>
                <strong className="account-stat-value">
                  {noteCount(recognizedCount)}
                </strong>
              </article>
              <article className="account-stat-card">
                <span className="account-stat-icon account-stat-icon-warning">
                  <Clock3 size={19} aria-hidden="true" />
                </span>
                <span className="account-stat-label">Не распознано</span>
                <strong className="account-stat-value">
                  {noteCount(unrecognizedCount)}
                </strong>
              </article>
              <article className="account-stat-card">
                <span className="account-stat-icon account-stat-icon-accent">
                  <Layers size={19} aria-hidden="true" />
                </span>
                <span className="account-stat-label">С аннотациями</span>
                <strong className="account-stat-value" aria-live="polite">
                  {isAnnotationStatsLoading
                    ? "…"
                    : annotationCount === null
                      ? "—"
                      : formatCount(annotationCount)}
                </strong>
                {annotationStatsError && (
                  <span className="account-stat-error" role="status">
                    {annotationStatsError}{" "}
                    <button type="button" onClick={onRetryAnnotations}>
                      Повторить
                    </button>
                  </span>
                )}
              </article>
            </div>
          </section>

          <section
            className="account-section account-daily-section"
            aria-labelledby="account-daily-title"
          >
            <div className="account-section-heading account-daily-heading">
              <div>
                <h2 id="account-daily-title">Статистика по дням</h2>
                <p>Количество загруженных конспектов за выбранный период.</p>
              </div>
              <div className="account-period-switch" aria-label="Период статистики">
                {([7, 14, 30] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={dailyPeriod === period}
                    onClick={() => setDailyPeriod(period)}
                  >
                    {period} дн.
                  </button>
                ))}
              </div>
            </div>

            {isNotesLoading ? (
              <p className="account-daily-empty" role="status">
                Загружаем статистику…
              </p>
            ) : (
              <>
                <div className="account-daily-chart-wrap">
                  <div
                    className="account-daily-chart"
                    role="list"
                    aria-label="Количество загруженных конспектов по дням"
                  >
                    {dailyNoteStats.map((stats) => {
                      const pending = Math.max(
                        0,
                        stats.total -
                          stats.recognized -
                          stats.errors -
                          stats.pdf,
                      );
                      const barHeight =
                        (stats.total / maxDailyNoteCount) * 100;
                      const dateLabel = stats.date.toLocaleDateString(
                        "ru-RU",
                        { day: "numeric", month: "short" },
                      );
                      const accessibleDate = stats.date.toLocaleDateString(
                        "ru-RU",
                        { weekday: "long", day: "numeric", month: "long" },
                      );

                      return (
                        <div
                          key={getLocalDateKey(stats.date)}
                          className="account-daily-chart-column"
                          role="listitem"
                          aria-label={`${accessibleDate}: всего ${formatCount(stats.total)}, распознано ${formatCount(stats.recognized)}, ошибок OCR ${formatCount(stats.errors)}, PDF ${formatCount(stats.pdf)}, в обработке ${formatCount(pending)}.`}
                        >
                          <span
                            className="account-daily-chart-value"
                            aria-hidden="true"
                          >
                            {formatCount(stats.total)}
                          </span>
                          <div
                            className="account-daily-chart-plot"
                            aria-hidden="true"
                          >
                            <div
                              className="account-daily-chart-bar"
                              style={{ height: `${barHeight}%` }}
                            >
                              {stats.recognized > 0 && (
                                <span
                                  className="account-daily-chart-segment account-daily-chart-recognized"
                                  style={{ flexGrow: stats.recognized }}
                                />
                              )}
                              {stats.errors > 0 && (
                                <span
                                  className="account-daily-chart-segment account-daily-chart-errors"
                                  style={{ flexGrow: stats.errors }}
                                />
                              )}
                              {stats.pdf > 0 && (
                                <span
                                  className="account-daily-chart-segment account-daily-chart-pdf"
                                  style={{ flexGrow: stats.pdf }}
                                />
                              )}
                              {pending > 0 && (
                                <span
                                  className="account-daily-chart-segment account-daily-chart-pending"
                                  style={{ flexGrow: pending }}
                                />
                              )}
                            </div>
                          </div>
                          <span
                            className="account-daily-chart-label"
                            aria-hidden="true"
                          >
                            {dateLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <ul className="account-daily-legend" aria-label="Обозначения диаграммы">
                  <li>
                    <span className="account-daily-legend-dot account-daily-chart-recognized" />
                    Распознано
                  </li>
                  <li>
                    <span className="account-daily-legend-dot account-daily-chart-errors" />
                    Ошибки OCR
                  </li>
                  <li>
                    <span className="account-daily-legend-dot account-daily-chart-pdf" />
                    PDF
                  </li>
                  <li>
                    <span className="account-daily-legend-dot account-daily-chart-pending" />
                    В обработке
                  </li>
                </ul>
                {notesWithoutDateCount > 0 && (
                  <p className="account-daily-note">
                    Без даты создания: {formatCount(notesWithoutDateCount)}.
                    {" "}Эти записи не включены в статистику по дням.
                  </p>
                )}
              </>
            )}
          </section>

          <nav className="account-section account-navigation" aria-label="Разделы личного кабинета">
            <button
              type="button"
              className="account-navigation-card"
              onClick={onOpenNotes}
            >
              <BookOpen size={20} aria-hidden="true" />
              <span>
                <strong>Мои конспекты</strong>
                <small>Перейти к списку</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <a className="account-navigation-card" href="#account-statistics">
              <BarChart3 size={20} aria-hidden="true" />
              <span>
                <strong>Моя статистика</strong>
                <small>Показатели использования</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="account-navigation-card" href="#account-profile">
              <UserRound size={20} aria-hidden="true" />
              <span>
                <strong>Профиль</strong>
                <small>Настройки профиля</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="account-navigation-card" href="#account-settings">
              <Settings size={20} aria-hidden="true" />
              <span>
                <strong>Настройки</strong>
                <small>Доступность функций</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="account-navigation-card"
              onClick={onOpenFaq}
            >
              <CircleHelp size={20} aria-hidden="true" />
              <span>
                <strong>Помощь и FAQ</strong>
                <small>Инструкции по сайту</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </nav>

          <div className="account-details-grid">
            <section className="account-info-card" id="account-profile">
              <div className="account-info-heading">
                <UserRound size={19} aria-hidden="true" />
                <h2>Настройки профиля</h2>
              </div>
              <dl className="account-profile-list">
                <div>
                  <dt>Текущая почта</dt>
                  <dd>{email ?? "Не удалось определить из токена"}</dd>
                </div>
                <div>
                  <dt>Текущий username</dt>
                  <dd>{username || "Не задан"}</dd>
                </div>
              </dl>
              <form className="account-profile-form" onSubmit={handleProfileSubmit}>
                <label>
                  <span>Электронная почта</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={profileEmail}
                    onChange={(event) => setProfileEmail(event.target.value)}
                    disabled={isProfileLoading || isSavingProfile}
                  />
                </label>
                <label>
                  <span>Username</span>
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    minLength={3}
                    maxLength={20}
                    pattern="[A-Za-z0-9_]{3,20}"
                    title="От 3 до 20 символов: латинские буквы, цифры и подчёркивание."
                    placeholder="Например, student_01"
                    required
                    value={profileUsername}
                    onChange={(event) => setProfileUsername(event.target.value)}
                    disabled={isProfileLoading || isSavingProfile}
                  />
                </label>
                <p className="account-profile-hint">
                  Username: 3–20 символов, латинские буквы, цифры и
                  подчёркивание. Подтверждение почты не требуется.
                </p>
                {profileLoadError && (
                  <p className="account-profile-error" role="alert">
                    {profileLoadError}
                  </p>
                )}
                {profileSaveError && (
                  <p className="account-profile-error" role="alert">
                    {profileSaveError}
                  </p>
                )}
                {profileSaveSuccess && (
                  <p className="account-profile-success" role="status">
                    {profileSaveSuccess}
                  </p>
                )}
                <button
                  className="account-save-profile-button"
                  type="submit"
                  disabled={isProfileLoading || isSavingProfile}
                >
                  {isSavingProfile
                    ? "Сохраняем…"
                    : isProfileLoading
                      ? "Загружаем профиль…"
                      : "Сохранить изменения"}
                </button>
              </form>
            </section>

            <section className="account-info-card" id="account-settings">
              <div className="account-info-heading">
                <Settings size={19} aria-hidden="true" />
                <h2>Настройки</h2>
              </div>
              <InterfaceSettingsPanel />
            </section>
          </div>

          <section className="account-logout-section">
            <div>
              <h2>Завершить сеанс</h2>
              <p>Выход удалит сохранённый вход на этом устройстве.</p>
            </div>
            <button
              type="button"
              className="account-logout-button"
              onClick={() => {
                if (confirmLogout) setConfirmingLogout(true);
                else onLogout();
              }}
            >
              <LogOut size={18} aria-hidden="true" />
              Выйти из аккаунта
            </button>
          </section>
        </div>

        {confirmingLogout && createPortal(
          <div className="account-confirm-overlay" role="presentation">
            <section
              className="account-confirm-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="account-logout-title"
              aria-describedby="account-logout-description"
            >
              <h2 id="account-logout-title">Выйти из аккаунта?</h2>
              <p id="account-logout-description">
                Для продолжения работы потребуется снова войти.
              </p>
              <div className="account-confirm-actions">
                <button
                  type="button"
                  className="account-cancel-button"
                  onClick={() => setConfirmingLogout(false)}
                >
                  Остаться
                </button>
                <button
                  type="button"
                  className="account-logout-button"
                  onClick={onLogout}
                >
                  <LogOut size={17} aria-hidden="true" />
                  Выйти
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
      </section>
    </div>
  );
}
