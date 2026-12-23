# Конспектолог
ПРЕЗЕНТАЦИЯ—-https://disk.yandex.ru/d/N1RsCZ41id6jXw
Веб-приложение для хранения и организации учебных конспектов. Загружайте фотографии рукописных записей, распознавайте текст, добавляйте аннотации и группируйте материалы по предметам.

## Возможности

- Регистрация и вход по email или имени пользователя.
- Загрузка изображений JPG, PNG и WEBP с распознаванием рукописного текста через Yandex Cloud Vision OCR.
- Загрузка и просмотр PDF-файлов.
- Редактирование распознанного текста и аннотирование изображений.
- Организация конспектов по предметам.
- Настройки внешнего вида и поведения интерфейса.

Для загрузки файлов действует ограничение размера 10 МБ. Для OCR необходимы учётные данные Yandex Cloud.

## Технологии

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python, FastAPI
- **База данных:** SQLite, SQLModel
- **OCR:** Yandex Cloud Vision
- **Редактор аннотаций:** Fabric.js

## Структура проекта

```text
backend/
  app/
    api/        # API для заметок, авторизации и настроек
    database.py
    models.py
    ocr.py
  main.py
  requirements.txt

frontend/
  src/
    components/
    App.tsx
  package.json
```

## Требования

- Python 3.10 или новее
- Node.js и npm
- Для распознавания изображений — сервисный аккаунт Yandex Cloud с доступом к OCR

## Установка и запуск

### 1. Backend

Из корневой папки проекта:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Создайте файл `backend/.env` и укажите параметры Yandex Cloud:

```env
SECRET_KEY=замените-на-длинный-случайный-секрет
YANDEX_CLOUD_FOLDER_ID=идентификатор-каталога
YANDEX_SERVICE_ACCOUNT_KEY_JSON=путь-к-json-ключу
```

`YANDEX_SERVICE_ACCOUNT_KEY_JSON` — путь к JSON-файлу сервисного аккаунта. Относительные пути разрешаются относительно папки `backend`. Не добавляйте секретный ключ или файл учётных данных в Git.

Запустите сервер:

```bash
uvicorn main:app --reload
```

Backend будет доступен по адресу `http://localhost:8000`. Документация API: `http://localhost:8000/docs`.

### 2. Frontend

Откройте второй терминал из корневой папки проекта:

```bash
cd frontend
npm install
npm run dev
```

Откройте адрес Vite, показанный в терминале (обычно `http://localhost:5173`). Frontend обращается к API по адресу `http://localhost:8000/api`.

## Полезные команды

Из папки `frontend`:

```bash
npm run build  # проверка TypeScript и production-сборка
npm run lint   # проверка lint
npm run preview
```

SQLite-база `site_ocr.db` создаётся backend при запуске. Загруженные файлы сохраняются в `backend/uploads/`.
