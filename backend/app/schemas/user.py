from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, field_validator
from schemas.agent import AgentSummary


# Schema para criação de usuário
class UserCreate(BaseModel):
    email: EmailStr
    first_name: str
    last_name: Optional[str] = None
    nif: Optional[str] = None
    company_code: Optional[str] = None
    company_name: Optional[str] = None
    password: Optional[str] = None
    send_activation_email: bool = False

    @field_validator("first_name")
    def validate_first_name(cls, v):
        if len(v) < 3:
            raise ValueError("Nome deve ter pelo menos 3 caracteres")
        if len(v) > 100:
            raise ValueError("Nome deve ter no máximo 100 caracteres")
        if not v.replace(" ", "").isalnum():
            raise ValueError("Nome deve conter apenas letras, números e espaços")
        return v

    @field_validator("last_name")
    def validate_last_name(cls, v):
        if len(v) < 3:
            raise ValueError("Sobrenome deve ter pelo menos 3 caracteres")
        if len(v) > 100:
            raise ValueError("Sobrenome deve ter no máximo 100 caracteres")
        if not v.replace(" ", "").isalnum():
            raise ValueError("Sobrenome deve conter apenas letras, números e espaços")
        return v

    @field_validator("password")
    def validate_password(cls, v):
        if v is None:
            return v
        if len(v) < 8:
            raise ValueError("Senha deve ter pelo menos 8 caracteres")
        if len(v) > 20:
            raise ValueError("Senha deve ter no máximo 20 caracteres")
        return v

    @field_validator("nif")
    def validate_nif(cls, v):
        if v is None:
            return v
        if len(v) != 9 or not v.isdigit():
            raise ValueError("NIF deve conter exatamente 9 dígitos")
        return v


class UserAgentInfo(BaseModel):
    agent_id: int
    agent: AgentSummary
    is_default: bool

    class Config:
        from_attributes = True


# Schema para login
class UserLogin(BaseModel):
    email: EmailStr
    password: str


# Schema para resposta do usuário (sem senha)
class UserResponse(BaseModel):
    id: int
    email: str
    first_name: str
    last_name: Optional[str] = None
    nif: Optional[str] = None
    company_code: Optional[str] = None
    company_name: Optional[str] = None
    agents: list[UserAgentInfo] = []
    is_active: bool
    is_verified: bool
    is_admin: bool
    must_change_password: bool = False
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# Schema para token de acesso
class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


# Schema para dados do token
class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[int] = None


# Schema para atualização de usuário
class UserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    nif: Optional[str] = None
    company_code: Optional[str] = None
    company_name: Optional[str] = None

    @field_validator("first_name")
    def validate_first_name(cls, v):
        if v and len(v) < 3:
            raise ValueError("Nome deve ter pelo menos 3 caracteres")
        if v and len(v) > 100:
            raise ValueError("Nome deve ter no máximo 100 caracteres")
        if v and not v.replace(" ", "").isalnum():
            raise ValueError("Nome deve conter apenas letras, números e espaços")
        return v

    @field_validator("last_name")
    def validate_last_name(cls, v):
        if v and len(v) < 3:
            raise ValueError("Sobrenome deve ter pelo menos 3 caracteres")
        if v and len(v) > 100:
            raise ValueError("Sobrenome deve ter no máximo 100 caracteres")
        if v and not v.replace(" ", "").isalnum():
            raise ValueError("Sobrenome deve conter apenas letras, números e espaços")
        return v

    @field_validator("nif")
    def validate_nif(cls, v):
        if v and (len(v) != 9 or not v.isdigit()):
            raise ValueError("NIF deve conter exatamente 9 dígitos")
        return v


# Schema para refresh token
class RefreshTokenRequest(BaseModel):
    refresh_token: str


# Schema para alteração de senha
class PasswordChange(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    def validate_new_password(cls, v):
        if len(v) < 8:
            raise ValueError("Nova senha deve ter pelo menos 8 caracteres")
        if len(v) > 20:
            raise ValueError("Nova senha deve ter no máximo 20 caracteres")
        return v


class SetupPassword(BaseModel):
    token: str
    password: str

    @field_validator("password")
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("Senha deve ter pelo menos 8 caracteres")
        if len(v) > 20:
            raise ValueError("Senha deve ter no máximo 20 caracteres")
        return v


class ForgotPassword(BaseModel):
    email: EmailStr


class UserCreateResponse(BaseModel):
    user: UserResponse
    generated_password: Optional[str] = None
    activation_email_sent: bool = False
    message: str


class SetupTokenResponse(BaseModel):
    valid: bool
    email: Optional[str] = None
    first_name: Optional[str] = None
