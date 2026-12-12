
import os
from dotenv import load_dotenv

load_dotenv()
from fastapi import FastAPI  
from fastapi.middleware.cors import CORSMiddleware

from app.api.notes import router as notes_router
from app.api.auth import router as auth_router
from app.api.settings import router as settings_router

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5500",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api")
app.include_router(notes_router, prefix="/api")
app.include_router(settings_router, prefix="/api")
