from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import Preset
from app.schemas import PresetCreate, PresetUpdate, PresetResponse

router = APIRouter(prefix="/api/presets", tags=["presets"])


@router.get("", response_model=list[PresetResponse])
async def list_presets(
    instrument: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    """List all presets, optionally filtered by instrument."""
    query = select(Preset).order_by(Preset.created_at.desc())
    if instrument:
        query = query.where(Preset.instrument == instrument)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("", response_model=PresetResponse, status_code=201)
async def create_preset(
    data: PresetCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new instrument preset."""
    preset = Preset(**data.model_dump())
    db.add(preset)
    await db.flush()
    await db.refresh(preset)
    return preset


@router.get("/{preset_id}", response_model=PresetResponse)
async def get_preset(
    preset_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Get a preset by ID."""
    preset = await db.get(Preset, preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="Preset not found")
    return preset


@router.put("/{preset_id}", response_model=PresetResponse)
async def update_preset(
    preset_id: int,
    data: PresetUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing preset."""
    preset = await db.get(Preset, preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="Preset not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(preset, key, value)

    await db.flush()
    await db.refresh(preset)
    return preset


@router.delete("/{preset_id}", status_code=204)
async def delete_preset(
    preset_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a preset."""
    preset = await db.get(Preset, preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="Preset not found")
    await db.delete(preset)
