import os
from contextlib import asynccontextmanager
from secrets import compare_digest

from fastapi import FastAPI, Header, HTTPException

from .inference import load_model
from .schemas import Recommendation, Result


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.model = load_model()
    yield
    app.state.model = None


app = FastAPI(title="byclothes ML", version="1.0.0", lifespan=lifespan)


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ready": app.state.model is not None}


@app.post("/recommend")
def recommend(body: Recommendation, authorization: str = Header(default="")) -> Result:
    token = os.getenv("ML_TOKEN")
    if token and not compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        raise HTTPException(401, "Неверный токен")
    model = app.state.model
    if model is None:
        raise HTTPException(503, "Модель ещё не подключена")
    allowed = {item.id for item in body.wardrobe}
    if body.anchor_id is not None and body.anchor_id not in allowed:
        raise HTTPException(422, "Выбранной вещи нет в гардеробе")
    result = Result.model_validate(model.predict(body))
    for look in result.outfits:
        ids = set(look.item_ids)
        if (len(ids) != len(look.item_ids) or not ids <= allowed
                or (body.anchor_id is not None and body.anchor_id not in ids)):
            raise HTTPException(500, "Модель вернула недопустимый набор вещей")
    return result
