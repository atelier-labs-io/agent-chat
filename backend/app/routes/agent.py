from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from config.database import get_db
from models.user import User
from routes.auth import get_current_active_user
from schemas.agent import (
    AgentCreate,
    AgentFromGroupResponse,
    AgentListResponse,
    AgentResponse,
    AgentSuggestionAssign,
    AgentSuggestionCreate,
    AgentSuggestionResponse,
    AgentSuggestionUpdate,
    AgentUpdate,
    UserAgentAssign,
    UserAgentResponse,
    UserAgentsFullResponse,
)
from services.agent import AgentService

router = APIRouter(prefix="/api/agents", tags=["Agents"])


@router.post("/", response_model=AgentResponse, status_code=status.HTTP_201_CREATED)
async def create_agent(
    agent_data: AgentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agent = AgentService.create_agent(db, agent_data)
    return agent


@router.get("/", response_model=list[AgentListResponse])
async def list_agents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agents = AgentService.list_agents(db)
    return agents


@router.get("/{agent_id}", response_model=AgentResponse)
async def get_agent(
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agent = AgentService.get_agent_by_id(db, agent_id)
    if not agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found"
        )
    return agent


@router.put("/{agent_id}", response_model=AgentResponse)
async def update_agent(
    agent_id: int,
    agent_data: AgentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agent = AgentService.update_agent(db, agent_id, agent_data)
    if not agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found"
        )
    return agent


@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent(
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    success = AgentService.delete_agent(db, agent_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found"
        )
    return


user_agent_router = APIRouter(prefix="/api/users", tags=["User Agents"])


@user_agent_router.get("/{user_id}/agents", response_model=UserAgentsFullResponse)
async def list_user_agents(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Lista agentes do usuário.

    Retorna:
    - individual: agentes atribuídos diretamente ao usuário
    - from_groups: agentes herdados dos grupos do usuário
    """
    result = AgentService.list_user_agents(db, user_id)

    # Converter agentes de grupo para o formato de resposta
    from_groups = [
        AgentFromGroupResponse(agent_id=agent.id, agent=agent, source="group")
        for agent in result["from_groups"]
    ]

    return UserAgentsFullResponse(individual=result["individual"], from_groups=from_groups)


@user_agent_router.post(
    "/{user_id}/agents",
    response_model=UserAgentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def assign_agent_to_user(
    user_id: int,
    assignment_data: UserAgentAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    user_agent = AgentService.assign_agent_to_user(
        db, user_id, assignment_data.agent_id, assignment_data.is_default
    )
    if not user_agent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Agent not found or already assigned to user",
        )
    return user_agent


@user_agent_router.delete(
    "/{user_id}/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def remove_agent_from_user(
    user_id: int,
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    success = AgentService.remove_agent_from_user(db, user_id, agent_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User-Agent association not found",
        )
    return


suggestion_router = APIRouter(prefix="/api/suggestions", tags=["Agent Suggestions"])


@suggestion_router.get("/", response_model=list[AgentSuggestionResponse])
async def list_all_agent_suggestions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suggestions = AgentService.list_all_agent_suggestions(db)
    return suggestions


@suggestion_router.get("/{agent_id}", response_model=list[AgentSuggestionResponse])
async def list_agent_suggestions(
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agent = AgentService.get_agent_by_id(db, agent_id)
    if not agent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found"
        )
    suggestions = AgentService.list_agent_suggestions(db, agent.id)
    return suggestions


@suggestion_router.post(
    "/", response_model=AgentSuggestionResponse, status_code=status.HTTP_201_CREATED
)
async def create_agent_suggestion(
    suggestion_data: AgentSuggestionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suggestion = AgentService.create_agent_suggestion(db, suggestion_data)
    return suggestion


@suggestion_router.put("/{suggestion_id}", response_model=AgentSuggestionResponse)
async def update_agent_suggestion(
    suggestion_id: int,
    suggestion_data: AgentSuggestionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suggestion = AgentService.update_agent_suggestion(
        db, suggestion_id, suggestion_data
    )
    if not suggestion:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent suggestion not found"
        )
    return suggestion


@suggestion_router.delete("/{suggestion_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent_suggestion(
    suggestion_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    success = AgentService.delete_agent_suggestion(db, suggestion_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Agent suggestion not found"
        )
    return
