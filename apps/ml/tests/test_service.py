import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.schemas import Result, Outfit

REQUEST = {"anchor_id": "a", "wardrobe": [
    {"id": "a", "name": "Кеды", "category": "shoes", "color": "белый"}
]}


class SamplePredictor:
    def predict(self, request):
        return Result(outfits=[Outfit(title="Тест", item_ids=[request.anchor_id])])


@patch.dict(os.environ, {"ML_TOKEN": ""})
class ServiceTests(unittest.TestCase):
    @patch("app.main.load_model", return_value=None)
    def test_not_ready(self, loader):
        with TestClient(app) as client:
            self.assertFalse(client.get("/health").json()["ready"])
            self.assertEqual(client.post("/recommend", json=REQUEST).status_code, 503)

    @patch("app.main.load_model", return_value=SamplePredictor())
    def test_prediction(self, loader):
        with TestClient(app) as client, patch.dict(os.environ, {"ML_TOKEN": "test"}):
            self.assertTrue(client.get("/health").json()["ready"])
            self.assertEqual(client.post("/recommend", json=REQUEST).status_code, 401)
            client.headers["Authorization"] = "Bearer test"
            response = client.post("/recommend", json=REQUEST)
            self.assertEqual(response.json()["outfits"][0]["item_ids"], ["a"])
            bad = dict(REQUEST, anchor_id="missing")
            self.assertEqual(client.post("/recommend", json=bad).status_code, 422)
            loader.assert_called_once()

    @patch("app.main.load_model")
    def test_foreign_id(self, loader):
        loader.return_value.predict.return_value = {"outfits": [
            {"title": "Тест", "item_ids": ["unknown"]}
        ]}
        with TestClient(app) as client:
            self.assertEqual(client.post("/recommend", json=REQUEST).status_code, 500)
