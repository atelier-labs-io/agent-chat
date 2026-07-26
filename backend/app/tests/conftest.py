import os

# Env mínimo antes de qualquer import da app (config/database.py cria o engine
# no import; a ligação só acontece quando é usada, e os testes fazem override).
os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost:5999/test")
os.environ.setdefault("SECRET_KEY", "test-secret-key")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from config.database import Base, get_db
from main import app
from models.branding import BrandAsset, BrandSettings

BRANDING_TABLES = [BrandSettings.__table__, BrandAsset.__table__]

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db():
    # Apenas as tabelas de branding (compatíveis com SQLite; outras usam JSONB)
    Base.metadata.create_all(bind=engine, tables=BRANDING_TABLES)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine, tables=BRANDING_TABLES)


@pytest.fixture()
def client(db):
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
