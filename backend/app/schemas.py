from pydantic import BaseModel, Field
from datetime import datetime


# ── Preset Schemas ──────────────────────────────────────────

class PresetCreate(BaseModel):
    name: str = Field(..., max_length=100)
    instrument: str = Field(..., pattern="^(drums|piano|guitar|theremin|beatpad)$")
    config: dict = Field(default_factory=dict)


class PresetUpdate(BaseModel):
    name: str | None = Field(None, max_length=100)
    config: dict | None = None


class PresetResponse(BaseModel):
    id: int
    name: str
    instrument: str
    config: dict
    is_default: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Sample Schemas ──────────────────────────────────────────

class SampleResponse(BaseModel):
    id: int
    name: str
    filename: str
    category: str
    instrument: str
    duration_ms: int | None
    file_size: int
    mime_type: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Session Schemas ─────────────────────────────────────────

class SessionCreate(BaseModel):
    name: str = Field(..., max_length=200)
    instrument: str = Field(..., pattern="^(drums|piano|guitar|theremin|beatpad)$")
    duration_ms: int = Field(default=0, ge=0)
    events: list[dict] = Field(default_factory=list)
    preset_id: int | None = None


class SessionUpdate(BaseModel):
    name: str = Field(..., max_length=200)


class SessionResponse(BaseModel):
    id: int
    name: str
    instrument: str
    duration_ms: int
    events: list[dict]
    preset_id: int | None
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Health ──────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str = "ok"
    version: str
    app_name: str
