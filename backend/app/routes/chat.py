"""
Rotas do Chat - Proxy para serviços externos
"""

import logging
import os

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from config.database import get_db
from models.agents import Agent
from models.user import User
from routes.auth import get_current_active_user
from services.agent import AgentService

# Configuração do logger
logger = logging.getLogger(__name__)

# Router para as rotas de chat
router = APIRouter(prefix="/api", tags=["Chat"])

AGENT_CHAT_API_URL = os.getenv("AGENT_CHAT_API_URL")
AGENT_CHAT_TIMEOUT = int(os.getenv("AGENT_CHAT_TIMEOUT", "60"))


async def get_user_agent(
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
) -> Agent:
    agent = AgentService.get_agent_by_id(db, agent_id)
    if not agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Agent with id '{agent_id}' not found",
        )
    if not agent.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Agent with id '{agent_id}' is inactive",
        )
    has_access = AgentService.user_has_agent_access(db, current_user.id, agent.id)
    if not has_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User does not have access to agent with id '{agent_id}'",
        )
    return agent


@router.get("/define-session")
async def define_session(
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Proxy para definir uma nova sessão de chat
    """
    try:
        user_id = current_user.email
        logger.info(f"Definindo sessão - user_id: {user_id}")

        agent = AgentService.get_agent_by_id(db, agent_id)
        if not agent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Agent with id '{agent_id}' not found",
            )

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{AGENT_CHAT_API_URL}/agent/api/session/",
                json={
                    "user_id": user_id,
                    "app_name": agent.app_name,
                    "context": {
                        "email": current_user.email,
                        "first_name": current_user.first_name,
                        "last_name": current_user.last_name,
                        "nif": current_user.nif,
                        "company_code": current_user.company_code,
                        "company_name": current_user.company_name,
                    },
                },
                headers={"Authorization": f"Bearer {agent.api_token}"},
                timeout=30.0,
            )

            if response.status_code >= 200 and response.status_code < 300:
                data = response.json()
                return data
            else:
                logger.error(
                    f"Erro ao definir sessão: {response.status_code} - {response.text}"
                )
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Erro no serviço de chat: {response.text}",
                )

    except httpx.TimeoutException:
        logger.error("Timeout ao conectar com o serviço de chat")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timeout ao conectar com o serviço de chat",
        )
    except httpx.RequestError as e:
        logger.error(f"Erro de conexão com o serviço de chat: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Erro de conexão com o serviço de chat",
        )
    except Exception as e:
        logger.error(f"Erro interno ao definir sessão: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno do servidor",
        )


@router.get("/chat")
async def chat(
    session_id: str = Query(..., description="ID da sessão"),
    query: str = Query(..., description="Mensagem/pergunta do usuário"),
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Proxy para enviar mensagem ao chat
    """
    try:
        user_id = current_user.email  # Usar email como identificador único
        logger.info(f"Enviando mensagem - user_id: {user_id}, session_id: {session_id}")

        agent = AgentService.get_agent_by_id(db, agent_id)
        if not agent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Agent not found",
            )

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{AGENT_CHAT_API_URL}/agent/api/execute/",
                json={
                    "app_name": agent.app_name,
                    "user_id": user_id,
                    "session_id": session_id,
                    "user_prompt": query,
                },
                headers={"Authorization": f"Bearer {agent.api_token}"},
                timeout=AGENT_CHAT_TIMEOUT,
            )

            if response.status_code == 200:
                data = response.json()
                logger.info("Mensagem enviada com sucesso")
                return {"agent_response": data["data"]["result"]["response"]}
            else:
                logger.error(
                    f"Erro ao enviar mensagem: {response.status_code} - {response.text}"
                )
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Erro no serviço de chat: {response.text}",
                )

    except httpx.TimeoutException:
        logger.error("Timeout ao enviar mensagem para o serviço de chat")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timeout ao processar mensagem",
        )
    except httpx.RequestError as e:
        logger.error(f"Erro de conexão ao enviar mensagem: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Erro de conexão com o serviço de chat",
        )
    except Exception as e:
        logger.error(f"Erro interno ao enviar mensagem: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno do servidor",
        )


@router.get("/list-sessions")
async def list_sessions(
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Proxy para listar sessões do usuário
    """
    try:
        user_id = current_user.email  # Usar email como identificador único
        logger.info(f"Listando sessões - user_id: {user_id}")

        agent = AgentService.get_agent_by_id(db, agent_id)
        if not agent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Agent not found",
            )

        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{AGENT_CHAT_API_URL}/agent/api/session/",
                params={
                    "user_id": user_id,
                    "app_name": agent.app_name,
                    "page": 1,
                    "page_size": 100,
                },
                headers={"Authorization": f"Bearer {agent.api_token}"},
                timeout=60.0,
            )

            if response.status_code == 200:
                data = response.json()
                logger.info(
                    f"Sessões listadas com sucesso: {len(data.get('sessions', []))} sessões"
                )
                return data
            else:
                logger.error(
                    f"Erro ao listar sessões: {response.status_code} - {response.text}"
                )
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Erro no serviço de chat: {response.text}",
                )

    except httpx.TimeoutException:
        logger.error("Timeout ao listar sessões")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timeout ao listar sessões",
        )
    except httpx.RequestError as e:
        logger.error(f"Erro de conexão ao listar sessões: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Erro de conexão com o serviço de chat",
        )
    except Exception as e:
        logger.error(f"Erro interno ao listar sessões: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno do servidor",
        )


@router.get("/session-events")
async def get_session_events(
    session_id: str = Query(..., description="ID da sessão"),
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Proxy para buscar eventos/diálogo de uma sessão específica
    Filtra apenas mensagens de chat (ignora function calls e responses)
    """
    try:
        user_id = current_user.email  # Usar email como identificador único
        logger.info(
            f"Buscando eventos da sessão - user_id: {user_id}, session_id: {session_id}"
        )

        agent = AgentService.get_agent_by_id(db, agent_id)
        if not agent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Agent not found",
            )

        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{AGENT_CHAT_API_URL}/agent/api/session-events/",
                params={
                    "app_name": agent.app_name,
                    "user_id": user_id,
                    "session_id": session_id,
                },
                headers={"Authorization": f"Bearer {agent.api_token}"},
                timeout=30.0,
            )

            if response.status_code == 200:
                data = response.json()
                logger.info("Eventos da sessão obtidos com sucesso")

                # Filtrar apenas mensagens de chat (ignorar function calls e responses)
                chat_messages = []
                events = data.get("events", [])

                for event in events:
                    # Ignorar eventos que são function calls ou responses
                    if event.get("function") is not None:
                        continue

                    # Processar mensagens do usuário e do assistente
                    if event.get("role") == "user":
                        chat_messages.append(
                            {
                                "id": f"user_{len(chat_messages)}",
                                "text": event.get("message", ""),
                                "sender": "user",
                                "timestamp": event.get("date", ""),
                                "isMarkdown": False,
                            }
                        )
                    elif event.get("role") == "assistant":
                        chat_messages.append(
                            {
                                "id": f"assistant_{len(chat_messages)}",
                                "text": event.get("message", ""),
                                "sender": "contact",
                                "timestamp": event.get("date", ""),
                                "isMarkdown": True,
                            }
                        )

                return {
                    "session_id": session_id,
                    "messages": chat_messages,
                    "total_events": len(events),
                    "chat_messages": len(chat_messages),
                }
            else:
                logger.error(
                    f"Erro ao buscar eventos da sessão: {response.status_code} - {response.text}"
                )
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Erro no serviço de chat: {response.text}",
                )

    except httpx.TimeoutException:
        logger.error("Timeout ao buscar eventos da sessão")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timeout ao buscar eventos da sessão",
        )
    except httpx.RequestError as e:
        logger.error(f"Erro de conexão ao buscar eventos da sessão: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Erro de conexão com o serviço de chat",
        )
    except Exception as e:
        logger.error(f"Erro interno ao buscar eventos da sessão: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno do servidor",
        )


@router.get("/chat-status")
async def chat_status(
    agent_id: int = Query(..., description="ID do agente"),
    db: Session = Depends(get_db),
):
    """
    Endpoint para verificar se o serviço de chat externo está disponível
    """
    agent = AgentService.get_agent_by_id(db, agent_id)
    if not agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agent not found",
        )
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{AGENT_CHAT_API_URL}/health", timeout=10.0)

            if response.status_code == 200:
                return {
                    "status": "ok",
                    "external_service": "available",
                    "message": "Serviço de chat externo disponível",
                }
            else:
                return JSONResponse(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    content={
                        "status": "error",
                        "external_service": "unavailable",
                        "message": "Serviço de chat externo indisponível",
                    },
                )

    except Exception:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "error",
                "external_service": "unavailable",
                "message": "Não foi possível conectar com o serviço de chat",
            },
        )
