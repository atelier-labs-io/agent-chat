from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from config.database import get_db
from models.user import User
from routes.auth import get_current_active_user
from schemas.group import (
    GroupCreate,
    GroupListResponse,
    GroupResponse,
    GroupUpdate,
    UserGroupAssign,
    UserGroupResponse,
)
from services.group import GroupService


router = APIRouter(prefix="/api/groups", tags=["Groups"])
user_group_router = APIRouter(prefix="/api/users", tags=["User Groups"])

@router.post("/", response_model=GroupResponse, status_code=status.HTTP_201_CREATED)
async def create_group(
    group_data: GroupCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    group = GroupService.create_group(db, group_data)
    return group

@router.get("/", response_model=GroupListResponse)
async def list_groups(
    skip: int = 0,
    limit: int = 100,
    active_only: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    groups, total = GroupService.list_groups(db, skip=skip, limit=limit, active_only=active_only)
    return GroupListResponse(groups=groups, total=total)

@router.get("/{group_id}", response_model=GroupResponse)
async def get_group(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    group = GroupService.get_group_by_id(db, group_id)
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Group not found"
        )
    return group

@router.put("/{group_id}", response_model=GroupResponse)
async def update_group(
    group_id: int,
    group_data: GroupUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    group = GroupService.update_group(db, group_id, group_data)
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Group not found"
        )
    return group

@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_group(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    success = GroupService.delete_group(db, group_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Group not found"
        )
    return

@router.get("/{group_id}/agents", response_model=list[int])
async def get_group_agents(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    agent_ids = GroupService.get_group_agent_ids(db, group_id)
    if agent_ids is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Group not found"
        )
    return agent_ids

@router.post("/{group_id}/agents/{agent_id}", status_code=status.HTTP_201_CREATED)
async def assign_agent_to_group(
    group_id: int,
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Apenas administradores"
        )
    result = GroupService.assign_agent_to_group(db, group_id, agent_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Grupo ou agente não encontrado, ou agente já associado"
        )
    return {"message": "Agente associado ao grupo com sucesso"}


@router.delete("/{group_id}/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_agent_from_group(
    group_id: int,
    agent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Apenas administradores"
        )
    success = GroupService.remove_agent_from_group(db, group_id, agent_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Associação não encontrada"
        )
    return

@user_group_router.post("/{user_id}/groups", response_model=UserGroupResponse)
async def assign_user_to_groups(
    user_id: int,
    assignment: UserGroupAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    for group_id in assignment.group_ids:
        GroupService.add_user_to_group(db, user_id, group_id)
    user_group_ids = GroupService.get_user_group_ids(db, user_id)
    return UserGroupResponse(user_id=user_id, group_ids=user_group_ids)

@user_group_router.get("/{user_id}/groups", response_model=UserGroupResponse)
async def list_user_groups(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    user_group_ids = GroupService.get_user_group_ids(db, user_id)
    return UserGroupResponse(user_id=user_id, group_ids=user_group_ids)

@user_group_router.delete("/{user_id}/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_user_from_group(
    user_id: int,
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    success = GroupService.remove_user_from_group(db, user_id, group_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User or Group not found"
        )
    return