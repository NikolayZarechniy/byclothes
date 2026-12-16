"""Адаптер обученной модели. Здесь подключаются библиотеки вашей команды."""
from pathlib import Path
from typing import Protocol

from .schemas import Recommendation, Result

MODELS = Path(__file__).resolve().parents[1] / "models"


class Predictor(Protocol):
    def predict(self, request: Recommendation) -> Result: ...


def load_model(directory: Path = MODELS) -> Predictor | None:
    """Вызывается один раз при старте каждого процесса сервиса."""
    # После обучения верните экземпляр своего адаптера с методом predict.
    # Например, return WardrobePredictor(directory / "stylist.onnx")
    return None
