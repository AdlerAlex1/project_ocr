from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlmodel import Session

from app.api.auth import get_current_user
from app.database import get_session
from app.models import User, UserSettings

router = APIRouter()

EditorTool = Literal[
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
]


class InterfaceSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    theme: Literal["dark", "light"] = "dark"
    accent: Literal["violet", "blue", "lavender", "graphite"] = "violet"
    glow: Literal["off", "low", "medium", "high"] = "medium"
    gradients: bool = True
    glass: bool = True
    text_size: Literal["small", "standard", "large"] = "standard"
    compact_ui: bool = False
    card_density: int = Field(default=2, ge=1, le=3)
    border_radius: int = Field(default=14, ge=6, le=24)
    animations: bool = True
    notes_view: Literal["list", "cards"] = "list"
    notes_detail: Literal["compact", "detailed"] = "detailed"
    note_sort: Literal["newest", "oldest", "title"] = "newest"
    notes_per_page: Literal[0, 10, 20, 50] = 0
    remember_last_section: bool = True
    last_section: Literal["notes", "subjects"] = "notes"
    default_editor_tool: EditorTool = "pen"
    pen_color: str = Field(default="#111827", pattern=r"^#[0-9A-Fa-f]{6}$")
    pen_width: int = Field(default=4, ge=1, le=48)
    marker_color: str = Field(default="#facc15", pattern=r"^#[0-9A-Fa-f]{6}$")
    marker_width: int = Field(default=18, ge=1, le=48)
    editor_zoom: int = Field(default=100, ge=50, le=300, multiple_of=10)
    remember_editor_tool: bool = True
    last_editor_tool: EditorTool = "pen"
    show_editor_toolbar: bool = True
    confirm_delete: bool = True
    confirm_logout: bool = True
    auto_save_settings: bool = True


def _get_user_id(user: User) -> int:
    if user.id is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Не удалось определить пользователя.",
        )
    return user.id


@router.get(
    "/users/me/settings",
    response_model=InterfaceSettings,
    tags=["settings"],
)
async def read_interface_settings(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> InterfaceSettings:
    settings_row = session.get(UserSettings, _get_user_id(current_user))
    if settings_row is None:
        return InterfaceSettings()

    try:
        return InterfaceSettings.model_validate_json(settings_row.settings_json)
    except ValidationError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Сохранённые настройки интерфейса повреждены.",
        ) from error


@router.put(
    "/users/me/settings",
    response_model=InterfaceSettings,
    tags=["settings"],
)
async def update_interface_settings(
    settings: InterfaceSettings,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> InterfaceSettings:
    user_id = _get_user_id(current_user)
    settings_row = session.get(UserSettings, user_id)
    if settings_row is None:
        settings_row = UserSettings(
            user_id=user_id,
            settings_json=settings.model_dump_json(),
        )
    else:
        settings_row.settings_json = settings.model_dump_json()

    session.add(settings_row)
    session.commit()
    return settings
