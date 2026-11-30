
import os
from datetime import datetime, timedelta

from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select
from pydantic import BaseModel, EmailStr

from app.database import get_session
from app.models import Note, Subject, User

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-this-123456789")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/token")

router = APIRouter()


def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password):
    return pwd_context.hash(password)


def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: Session = Depends(get_session)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Необходимо войти в аккаунт",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is not None:
            user = session.get(User, int(user_id))
        else:
            email = payload.get("sub")
            if not email:
                raise credentials_exception
            user = session.exec(
                select(User).where(User.email == email)
            ).first()
    except JWTError:
        raise credentials_exception
    except (TypeError, ValueError):
        raise credentials_exception

    if user is None:
        raise credentials_exception

    return user


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdateRequest(BaseModel):
    email: EmailStr | None = None
    nickname: str | None = None


def serialize_profile(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "nickname": user.nickname or f"Пользователь {user.id}",
    }


@router.get("/profile", tags=["auth"])
async def get_profile(current_user: User = Depends(get_current_user)):
    return serialize_profile(current_user)


@router.patch("/profile", tags=["auth"])
async def update_profile(
    req: ProfileUpdateRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    changes = req.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Укажите email или ник")

    if "email" in changes:
        email = changes["email"]
        if email is None:
            raise HTTPException(status_code=422, detail="Укажите корректный email")
        normalized_email = str(email).lower().strip()
        existing_email = session.exec(
            select(User).where(
                func.lower(User.email) == normalized_email,
                User.id != current_user.id,
            )
        ).first()
        if existing_email:
            raise HTTPException(status_code=409, detail="Этот email уже используется")
        current_user.email = normalized_email

    if "nickname" in changes:
        nickname = changes["nickname"]
        if nickname is None:
            raise HTTPException(status_code=422, detail="Укажите ник")
        nickname = nickname.strip()
        if len(nickname) < 2 or len(nickname) > 32:
            raise HTTPException(
                status_code=422,
                detail="Ник должен содержать от 2 до 32 символов",
            )
        existing_nickname = session.exec(
            select(User).where(
                func.lower(User.nickname) == nickname.lower(),
                User.id != current_user.id,
            )
        ).first()
        if existing_nickname:
            raise HTTPException(status_code=409, detail="Этот ник уже занят")
        current_user.nickname = nickname

    try:
        session.add(current_user)
        session.commit()
        session.refresh(current_user)
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Email или ник уже используется")

    return serialize_profile(current_user)


@router.get("/stats", tags=["auth"])
async def get_statistics(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    user_notes = select(Note).where(Note.user_id == current_user.id).subquery()
    total = session.exec(select(func.count()).select_from(user_notes)).one()
    done = session.exec(
        select(func.count()).select_from(user_notes).where(user_notes.c.status == "done")
    ).one()
    errors = session.exec(
        select(func.count()).select_from(user_notes).where(user_notes.c.status == "error")
    ).one()
    pdfs = session.exec(
        select(func.count()).select_from(user_notes).where(user_notes.c.status == "pdf")
    ).one()
    subjects = session.exec(
        select(func.count()).select_from(Subject).where(Subject.user_id == current_user.id)
    ).one()

    return {
        "notes_total": total,
        "notes_done": done,
        "notes_errors": errors,
        "pdf_total": pdfs,
        "subjects_total": subjects,
    }


@router.post("/register", tags=["auth"])
async def register(
    req: RegisterRequest,
    session: Session = Depends(get_session)
):
    email = req.email.lower().strip()

    existing = session.exec(
        select(User).where(User.email == email)
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Пользователь с таким email уже существует"
        )

    new_user = User(
        email=email,
        hashed_password=get_password_hash(req.password)
    )

    session.add(new_user)
    session.commit()
    session.refresh(new_user)

    return {
        "message": "Пользователь успешно создан",
        "email": new_user.email
    }


@router.post("/token", tags=["auth"])
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    session: Session = Depends(get_session),
):
    email = form_data.username.lower().strip()

    user = session.exec(
        select(User).where(User.email == email)
    ).first()

    if not user or not verify_password(
        form_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Неверный email или пароль",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        data={"sub": user.email, "user_id": user.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }
