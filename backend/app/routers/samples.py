import shutil
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import Sample
from app.schemas import SampleResponse
from app.config import settings

router = APIRouter(prefix="/api/samples", tags=["samples"])


@router.get("", response_model=list[SampleResponse])
async def list_samples(
    instrument: str | None = None,
    category: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    """List all available audio samples."""
    query = select(Sample).order_by(Sample.created_at.desc())
    if instrument:
        query = query.where(Sample.instrument == instrument)
    if category:
        query = query.where(Sample.category == category)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/upload", response_model=SampleResponse, status_code=201)
async def upload_sample(
    file: UploadFile = File(...),
    name: str = Form(...),
    category: str = Form(...),
    instrument: str = Form(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload a custom audio sample."""
    # Validate file type
    allowed_types = {"audio/wav", "audio/mpeg", "audio/mp3", "audio/ogg", "audio/webm"}
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type: {file.content_type}. Allowed: {allowed_types}",
        )

    # Validate file size
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Max size: {settings.MAX_UPLOAD_SIZE // (1024*1024)}MB",
        )

    # Save file to disk
    upload_dir = settings.UPLOAD_DIR / instrument / category
    upload_dir.mkdir(parents=True, exist_ok=True)

    file_path = upload_dir / file.filename
    with open(file_path, "wb") as f:
        f.write(content)

    # Save metadata to database
    sample = Sample(
        name=name,
        filename=str(file_path),
        category=category,
        instrument=instrument,
        file_size=len(content),
        mime_type=file.content_type or "audio/wav",
    )
    db.add(sample)
    await db.flush()
    await db.refresh(sample)
    return sample


@router.delete("/{sample_id}", status_code=204)
async def delete_sample(
    sample_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete an audio sample and its file."""
    sample = await db.get(Sample, sample_id)
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    # Remove file from disk
    file_path = Path(sample.filename)
    if file_path.exists():
        file_path.unlink()

    await db.delete(sample)
