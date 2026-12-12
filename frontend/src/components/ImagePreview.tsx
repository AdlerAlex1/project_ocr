import { useEffect, useState } from "react";
import type { AxiosInstance } from "axios";
import { X } from "lucide-react";
import type { Note } from "./editor/editor.types";
import "./image-preview.css";

interface ImagePreviewProps {
  note: Note;
  api: AxiosInstance;
  onClose: () => void;
}

export default function ImagePreview({
  note,
  api,
  onClose,
}: ImagePreviewProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    let objectUrl: string | null = null;

    void api
      .get<Blob>(`/notes/${note.id}/file`, { responseType: "blob" })
      .then(({ data }) => {
        const nextUrl = URL.createObjectURL(data);
        if (!isActive) {
          URL.revokeObjectURL(nextUrl);
          return;
        }
        objectUrl = nextUrl;
        setImageUrl(nextUrl);
      })
      .catch(() => {
        if (isActive) {
          setLoadError("Не удалось загрузить исходное изображение.");
        }
      });

    return () => {
      isActive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, note.id]);

  return (
    <div
      className="image-preview-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="image-preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-preview-title"
        aria-busy={!imageUrl && !loadError}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="image-preview-header">
          <h2 id="image-preview-title" className="image-preview-title">
            Предпросмотр: {note.filename}
          </h2>
          <button
            type="button"
            className="faq-header-button"
            onClick={onClose}
            aria-label="Закрыть предпросмотр"
            title="Закрыть предпросмотр"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="image-preview-content">
          {imageUrl ? (
            <img src={imageUrl} alt={note.filename} draggable={false} />
          ) : loadError ? (
            <p role="alert">{loadError}</p>
          ) : (
            <p role="status">Загружаем исходное изображение…</p>
          )}
        </div>
      </section>
    </div>
  );
}
