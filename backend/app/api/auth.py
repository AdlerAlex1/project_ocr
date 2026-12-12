
import os
import re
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
from app.models import User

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
        email = payload.get("sub")
        if not email:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = session.exec(
        select(User).where(User.email == email)
    ).first()

    if user is None:
        raise credentials_exception

    return user


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdate(BaseModel):
    email: EmailStr
    username: str


class UserProfile(BaseModel):
    email: str
    username: str | None


class ProfileUpdateResponse(UserProfile):
    access_token: str
    token_type: str = "bearer"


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
    identifier = form_data.username.strip()

    if "@" in identifier:
        user = session.exec(
            select(User).where(User.email == identifier.lower())
        ).first()
    else:
        user = session.exec(
            select(User).where(User.username == identifier.lower())
        ).first()

    if not user or not verify_password(
        form_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Неверный логин или пароль.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        data={"sub": user.email, "user_id": user.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


@router.get("/users/me", response_model=UserProfile, tags=["profile"])
async def read_current_profile(
    current_user: User = Depends(get_current_user),
):
    return UserProfile(
        email=current_user.email,
        username=current_user.username,
    )


@router.patch(
    "/users/me",
    response_model=ProfileUpdateResponse,
    tags=["profile"],
)
async def update_current_profile(
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    email = str(data.email).strip().lower()
    username = data.username.strip()
    if not re.fullmatch(r"[A-Za-z0-9_]{3,20}", username):
        raise HTTPException(
            status_code=422,
            detail=(
                "Username должен содержать от 3 до 20 символов: "
                "латинские буквы, цифры и подчёркивание."
            ),
        )

    email_owner = session.exec(
        select(User).where(
            func.lower(User.email) == email,
            User.id != current_user.id,
        )
    ).first()
    if email_owner:
        raise HTTPException(
            status_code=409,
            detail="Этот email уже используется другим пользователем.",
        )

    username_owner = session.exec(
        select(User).where(
            User.username == username,
            User.id != current_user.id,
        )
    ).first()
    if username_owner:
        raise HTTPException(
            status_code=409,
            detail="Этот username уже занят.",
        )

    current_user.email = email
    current_user.username = username
    session.add(current_user)
    try:
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail="Email или username уже занят другим пользователем.",
        ) from error
    session.refresh(current_user)

    access_token = create_access_token(
        data={"sub": current_user.email, "user_id": current_user.id}
    )
    return ProfileUpdateResponse(
        email=current_user.email,
        username=current_user.username,
        access_token=access_token,
    )
