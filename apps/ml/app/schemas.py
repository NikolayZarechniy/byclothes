from typing import Literal

from pydantic import BaseModel, Field


class Item(BaseModel):
    id: str
    name: str
    category: Literal["top", "bottom", "shoes", "outerwear", "accessory", "dress"]
    color: str
    image_base64: str | None = None
    mime_type: Literal["image/jpeg"] | None = None


class Recommendation(BaseModel):
    anchor_id: str | None = None
    prompt: str = Field(default="", max_length=500)
    occasion: str = Field(default="", max_length=80)
    styles: list[str] = Field(default_factory=list, max_length=10)
    wardrobe: list[Item] = Field(min_length=1)


class Outfit(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    style: str = Field(default="", max_length=60)
    item_ids: list[str] = Field(min_length=1, max_length=12)
    reason: str = Field(default="", max_length=1000)


class Result(BaseModel):
    outfits: list[Outfit] = Field(max_length=5)
