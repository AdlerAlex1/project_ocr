import type { EditorTool } from "./components/editor/editor.types";

export interface InterfacePreferences {
  theme: "dark" | "light";
  accent: "violet" | "blue" | "lavender" | "graphite";
  glow: "off" | "low" | "medium" | "high";
  gradients: boolean;
  glass: boolean;
  text_size: "small" | "standard" | "large";
  compact_ui: boolean;
  card_density: number;
  border_radius: number;
  animations: boolean;
  notes_view: "list" | "cards";
  notes_detail: "compact" | "detailed";
  note_sort: "newest" | "oldest" | "title";
  notes_per_page: 0 | 10 | 20 | 50;
  remember_last_section: boolean;
  last_section: "notes" | "subjects";
  default_editor_tool: EditorTool;
  pen_color: string;
  pen_width: number;
  marker_color: string;
  marker_width: number;
  editor_zoom: number;
  remember_editor_tool: boolean;
  last_editor_tool: EditorTool;
  show_editor_toolbar: boolean;
  confirm_delete: boolean;
  confirm_logout: boolean;
  auto_save_settings: boolean;
}

export const DEFAULT_PREFERENCES: InterfacePreferences = {
  theme: "dark",
  accent: "violet",
  glow: "medium",
  gradients: true,
  glass: true,
  text_size: "standard",
  compact_ui: false,
  card_density: 2,
  border_radius: 14,
  animations: true,
  notes_view: "list",
  notes_detail: "detailed",
  note_sort: "newest",
  notes_per_page: 0,
  remember_last_section: true,
  last_section: "notes",
  default_editor_tool: "pen",
  pen_color: "#111827",
  pen_width: 4,
  marker_color: "#facc15",
  marker_width: 18,
  editor_zoom: 100,
  remember_editor_tool: true,
  last_editor_tool: "pen",
  show_editor_toolbar: true,
  confirm_delete: true,
  confirm_logout: true,
  auto_save_settings: true,
};

const editorTools: readonly EditorTool[] = [
  "pen",
  "marker",
  "eraser",
  "pan",
  "select",
  "text",
  "line",
  "arrow",
  "rectangle",
  "circle",
];
const themes = ["dark", "light"] as const;
const accents = ["violet", "blue", "lavender", "graphite"] as const;
const glowLevels = ["off", "low", "medium", "high"] as const;
const textSizes = ["small", "standard", "large"] as const;
const notesViews = ["list", "cards"] as const;
const noteDetails = ["compact", "detailed"] as const;
const noteSortModes = ["newest", "oldest", "title"] as const;
const sections = ["notes", "subjects"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChoice<T extends readonly string[]>(
  value: unknown,
  choices: T,
): value is T[number] {
  return typeof value === "string" && choices.some((choice) => choice === value);
}

function isBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function isIntegerInRange(
  value: unknown,
  minimum: number,
  maximum: number,
  fallback: number,
): number {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= maximum
    ? value
    : fallback;
}

function isHexColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value)
    ? value
    : fallback;
}

export function parsePreferences(value: unknown): InterfacePreferences {
  const record = isRecord(value) ? value : {};
  const defaults = DEFAULT_PREFERENCES;
  const pageSizes = [0, 10, 20, 50] as const;
  const pageSize = pageSizes.find((size) => size === record.notes_per_page);
  const zoom = isIntegerInRange(record.editor_zoom, 50, 300, defaults.editor_zoom);

  return {
    theme: isChoice(record.theme, themes)
      ? record.theme
      : defaults.theme,
    accent: isChoice(record.accent, accents)
      ? record.accent
      : defaults.accent,
    glow: isChoice(record.glow, glowLevels)
      ? record.glow
      : defaults.glow,
    gradients: isBoolean(record.gradients, defaults.gradients),
    glass: isBoolean(record.glass, defaults.glass),
    text_size: isChoice(record.text_size, textSizes)
      ? record.text_size
      : defaults.text_size,
    compact_ui: isBoolean(record.compact_ui, defaults.compact_ui),
    card_density: isIntegerInRange(record.card_density, 1, 3, defaults.card_density),
    border_radius: isIntegerInRange(
      record.border_radius,
      6,
      24,
      defaults.border_radius,
    ),
    animations: isBoolean(record.animations, defaults.animations),
    notes_view: isChoice(record.notes_view, notesViews)
      ? record.notes_view
      : defaults.notes_view,
    notes_detail: isChoice(record.notes_detail, noteDetails)
      ? record.notes_detail
      : defaults.notes_detail,
    note_sort: isChoice(record.note_sort, noteSortModes)
      ? record.note_sort
      : defaults.note_sort,
    notes_per_page: pageSize ?? defaults.notes_per_page,
    remember_last_section: isBoolean(
      record.remember_last_section,
      defaults.remember_last_section,
    ),
    last_section: isChoice(record.last_section, sections)
      ? record.last_section
      : defaults.last_section,
    default_editor_tool: isChoice(record.default_editor_tool, editorTools)
      ? record.default_editor_tool
      : defaults.default_editor_tool,
    pen_color: isHexColor(record.pen_color, defaults.pen_color),
    pen_width: isIntegerInRange(record.pen_width, 1, 48, defaults.pen_width),
    marker_color: isHexColor(record.marker_color, defaults.marker_color),
    marker_width: isIntegerInRange(record.marker_width, 1, 48, defaults.marker_width),
    editor_zoom: zoom - (zoom % 10),
    remember_editor_tool: isBoolean(
      record.remember_editor_tool,
      defaults.remember_editor_tool,
    ),
    last_editor_tool: isChoice(record.last_editor_tool, editorTools)
      ? record.last_editor_tool
      : defaults.last_editor_tool,
    show_editor_toolbar: isBoolean(
      record.show_editor_toolbar,
      defaults.show_editor_toolbar,
    ),
    confirm_delete: isBoolean(record.confirm_delete, defaults.confirm_delete),
    confirm_logout: isBoolean(record.confirm_logout, defaults.confirm_logout),
    auto_save_settings: isBoolean(
      record.auto_save_settings,
      defaults.auto_save_settings,
    ),
  };
}
