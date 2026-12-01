from fastapi import APIRouter, HTTPException

from job_roles_data import JOB_ROLES
from models import JobRole

router = APIRouter(prefix="/api/roles", tags=["roles"])


@router.get("", response_model=list[JobRole])
async def list_roles():
    return JOB_ROLES


@router.get("/{role_id}", response_model=JobRole)
async def get_role(role_id: str):
    for role in JOB_ROLES:
        if role.id == role_id:
            return role
    raise HTTPException(status_code=404, detail="Role not found")
