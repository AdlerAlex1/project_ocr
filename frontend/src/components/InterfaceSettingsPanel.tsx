import { RotateCcw, Save, Sparkles } from "lucide-react";
import { usePreferences } from "../PreferencesContext";
import type { InterfacePreferences } from "../preferences";
import "./settings.css";

type PreferenceKey = keyof InterfacePreferences;

const editorToolOptions: Array<[InterfacePreferences["default_editor_tool"], string]> = [
  ["pen", "Перо"],
  ["marker", "Маркер"],
  ["eraser", "Ластик"],
  ["pan", "Перемещение"],
  ["select", "Выбор"],
  ["text", "Текст"],
  ["line", "Линия"],
  ["arrow", "Стрелка"],
  ["rectangle", "Прямоугольник"],
  ["circle", "Круг"],
];

export default function InterfaceSettingsPanel() {
  const {
    preferences,
    isLoaded,
    saveStatus,
    error,
    updatePreferences,
    resetPreferences,
    savePreferences,
  } = usePreferences();
  const update = <Key extends PreferenceKey>(
    key: Key,
    value: InterfacePreferences[Key],
  ) => updatePreferences({ [key]: value } as Pick<InterfacePreferences, Key>);

  const statusText = {
    idle: "Изменения будут сохраняться автоматически.",
    unsaved: "Есть несохранённые изменения.",
    saving: "Сохраняем настройки…",
    saved: "Настройки сохранены.",
    error: "Не удалось сохранить настройки.",
  }[saveStatus];

  return (
    <div className="interface-settings" aria-label="Настройки интерфейса">
      <header className="settings-panel-heading">
        <div>
          <p className="settings-kicker">ПЕРСОНАЛИЗАЦИЯ</p>
          <h3>Настройки интерфейса</h3>
          <p>Изменения сразу применяются к интерфейсу и сохраняются в вашем аккаунте.</p>
        </div>
        <span className="settings-save-status" role="status" aria-live="polite">
          {statusText}
        </span>
      </header>

      <div className="settings-preview" aria-label="Предпросмотр оформления">
        <span className="settings-preview-icon" aria-hidden="true">
          <Sparkles size={18} />
        </span>
        <div>
          <strong>Так выглядит ваш интерфейс</strong>
          <span>Предпросмотр обновляется сразу при изменении настроек.</span>
        </div>
        <button type="button" className="settings-preview-button">
          Пример кнопки
        </button>
      </div>

      <fieldset className="settings-group">
        <legend>1. Внешний вид</legend>
        <div className="settings-grid">
          <label className="settings-field">
            <span>Тема</span>
            <select
              value={preferences.theme}
              onChange={(event) =>
                update("theme", event.target.value as InterfacePreferences["theme"])
              }
              disabled={!isLoaded}
            >
              <option value="dark">Тёмная</option>
              <option value="light">Светлая</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Углы элементов: {preferences.border_radius} px</span>
            <input
              type="range"
              min="6"
              max="24"
              step="1"
              value={preferences.border_radius}
              onChange={(event) => update("border_radius", Number(event.target.value))}
              disabled={!isLoaded}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend>2. Цвета и эффекты</legend>
        <div className="settings-grid">
          <label className="settings-field">
            <span>Цветовой акцент</span>
            <select
              value={preferences.accent}
              onChange={(event) =>
                update("accent", event.target.value as InterfacePreferences["accent"])
              }
              disabled={!isLoaded}
            >
              <option value="violet">Фиолетовый</option>
              <option value="blue">Синий</option>
              <option value="lavender">Лавандовый</option>
              <option value="graphite">Графитовый</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Интенсивность свечения</span>
            <select
              value={preferences.glow}
              onChange={(event) =>
                update("glow", event.target.value as InterfacePreferences["glow"])
              }
              disabled={!isLoaded}
            >
              <option value="off">Выключено</option>
              <option value="low">Слабое</option>
              <option value="medium">Среднее</option>
              <option value="high">Сильное</option>
            </select>
          </label>
          <Switch
            label="Градиентный фон"
            checked={preferences.gradients}
            onChange={(value) => update("gradients", value)}
            disabled={!isLoaded}
          />
          <Switch
            label="Стеклянные поверхности"
            checked={preferences.glass}
            onChange={(value) => update("glass", value)}
            disabled={!isLoaded}
          />
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend>3. Текст и отображение</legend>
        <div className="settings-grid">
          <label className="settings-field">
            <span>Размер текста</span>
            <select
              value={preferences.text_size}
              onChange={(event) =>
                update(
                  "text_size",
                  event.target.value as InterfacePreferences["text_size"],
                )
              }
              disabled={!isLoaded}
            >
              <option value="small">Маленький</option>
              <option value="standard">Стандартный</option>
              <option value="large">Большой</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Плотность карточек: {preferences.card_density}</span>
            <input
              type="range"
              min="1"
              max="3"
              step="1"
              value={preferences.card_density}
              onChange={(event) => update("card_density", Number(event.target.value))}
              disabled={!isLoaded}
            />
          </label>
          <Switch
            label="Компактный интерфейс"
            checked={preferences.compact_ui}
            onChange={(value) => update("compact_ui", value)}
            disabled={!isLoaded}
          />
          <Switch
            label="Анимации"
            checked={preferences.animations}
            onChange={(value) => update("animations", value)}
            disabled={!isLoaded}
          />
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend>4. Личный кабинет</legend>
        <div className="settings-grid">
          <label className="settings-field">
            <span>Представление конспектов</span>
            <select
              value={preferences.notes_view}
              onChange={(event) =>
                update(
                  "notes_view",
                  event.target.value as InterfacePreferences["notes_view"],
                )
              }
              disabled={!isLoaded}
            >
              <option value="list">Список</option>
              <option value="cards">Карточки</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Подробность карточек</span>
            <select
              value={preferences.notes_detail}
              onChange={(event) =>
                update(
                  "notes_detail",
                  event.target.value as InterfacePreferences["notes_detail"],
                )
              }
              disabled={!isLoaded}
            >
              <option value="compact">Компактный</option>
              <option value="detailed">Подробный</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Сортировка</span>
            <select
              value={preferences.note_sort}
              onChange={(event) =>
                update("note_sort", event.target.value as InterfacePreferences["note_sort"])
              }
              disabled={!isLoaded}
            >
              <option value="newest">Сначала новые</option>
              <option value="oldest">Сначала старые</option>
              <option value="title">По названию</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Конспектов на странице</span>
            <select
              value={preferences.notes_per_page}
              onChange={(event) =>
                update("notes_per_page", Number(event.target.value) as InterfacePreferences["notes_per_page"])
              }
              disabled={!isLoaded}
            >
              <option value={0}>Все</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
          <Switch
            label="Запоминать последний раздел"
            checked={preferences.remember_last_section}
            onChange={(value) => update("remember_last_section", value)}
            disabled={!isLoaded}
          />
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend>5. Редактор</legend>
        <div className="settings-grid">
          <label className="settings-field">
            <span>Инструмент при открытии</span>
            <select
              value={preferences.default_editor_tool}
              onChange={(event) =>
                update(
                  "default_editor_tool",
                  event.target.value as InterfacePreferences["default_editor_tool"],
                )
              }
              disabled={!isLoaded}
            >
              {editorToolOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="settings-field">
            <span>Начальный масштаб: {preferences.editor_zoom}%</span>
            <input
              type="range"
              min="50"
              max="300"
              step="10"
              value={preferences.editor_zoom}
              onChange={(event) => update("editor_zoom", Number(event.target.value))}
              disabled={!isLoaded}
            />
          </label>
          <label className="settings-field settings-color-field">
            <span>Цвет пера</span>
            <input
              type="color"
              value={preferences.pen_color}
              onChange={(event) => update("pen_color", event.target.value)}
              disabled={!isLoaded}
            />
          </label>
          <label className="settings-field">
            <span>Толщина пера: {preferences.pen_width} px</span>
            <input
              type="range"
              min="1"
              max="48"
              value={preferences.pen_width}
              onChange={(event) => update("pen_width", Number(event.target.value))}
              disabled={!isLoaded}
            />
          </label>
          <label className="settings-field settings-color-field">
            <span>Цвет маркера</span>
            <input
              type="color"
              value={preferences.marker_color}
              onChange={(event) => update("marker_color", event.target.value)}
              disabled={!isLoaded}
            />
          </label>
          <label className="settings-field">
            <span>Толщина маркера: {preferences.marker_width} px</span>
            <input
              type="range"
              min="1"
              max="48"
              value={preferences.marker_width}
              onChange={(event) => update("marker_width", Number(event.target.value))}
              disabled={!isLoaded}
            />
          </label>
          <Switch
            label="Запоминать последний инструмент"
            checked={preferences.remember_editor_tool}
            onChange={(value) => update("remember_editor_tool", value)}
            disabled={!isLoaded}
          />
          <Switch
            label="Показывать панель инструментов"
            checked={preferences.show_editor_toolbar}
            onChange={(value) => update("show_editor_toolbar", value)}
            disabled={!isLoaded}
          />
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend>6. Поведение</legend>
        <div className="settings-grid">
          <Switch
            label="Подтверждать удаление конспекта"
            checked={preferences.confirm_delete}
            onChange={(value) => update("confirm_delete", value)}
            disabled={!isLoaded}
          />
          <Switch
            label="Подтверждать выход"
            checked={preferences.confirm_logout}
            onChange={(value) => update("confirm_logout", value)}
            disabled={!isLoaded}
          />
          <Switch
            label="Автоматически сохранять настройки"
            checked={preferences.auto_save_settings}
            onChange={(value) => update("auto_save_settings", value)}
            disabled={!isLoaded}
          />
        </div>
      </fieldset>

      {error && <p className="settings-error" role="alert">{error}</p>}

      <div className="settings-actions">
        <button
          type="button"
          className="settings-reset-button"
          onClick={resetPreferences}
          disabled={!isLoaded}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Сбросить настройки
        </button>
        <button
          type="button"
          className="settings-save-button"
          onClick={() => void savePreferences()}
          disabled={!isLoaded || saveStatus === "saving"}
        >
          <Save size={16} aria-hidden="true" />
          Сохранить настройки
        </button>
      </div>
    </div>
  );
}

function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <label className="settings-switch">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
      />
      <span className="settings-switch-track" aria-hidden="true" />
    </label>
  );
}
