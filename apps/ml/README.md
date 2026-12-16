# Подключение собственной модели

Сервис FastAPI принимает POST /recommend. Пока загрузчик возвращает None, GET /health показывает {"ready":false}, а POST /recommend возвращает HTTP 503. В приложении без ML_URL остаётся демо-режим. Сама нейросеть в комплект не входит.

## Подготовка

Выполните из корня репозитория в терминале macOS или Linux. Используйте Python 3.11+.

```sh
python3 -m venv apps/ml/.venv
source apps/ml/.venv/bin/activate
python3 -m pip install -r apps/ml/requirements-dev.txt
npm run ml
```

Сервис доступен на [порту 8001](http://127.0.0.1:8001/docs). При повторном запуске активируйте то же окружение. Для запуска без тестов достаточно requirements.txt.

## После обучения

1. Положите веса и сопутствующие файлы в [models](models/). Git игнорирует их. Добавьте библиотеку инференса в requirements.txt.
2. В [app/inference.py](app/inference.py) реализуйте класс с методом predict и верните его из load_model(directory). Загружайте веса в конструкторе. Сервис вызывает загрузчик один раз на процесс. Формат весов выбирает команда.
3. В predict передайте модели данные из request.wardrobe, request.styles, request.prompt, request.occasion и request.anchor_id. Для фото используйте base64.b64decode(item.image_base64), если поле заполнено. Примените предобработку из обучения. Демо-вещи могут быть без фото.
4. Верните Result из [app/schemas.py](app/schemas.py). Например, если ранжирование уже дало список selected_ids, результат можно собрать так

```python
from .schemas import Outfit, Result

return Result(outfits=[Outfit(title="На каждый день", item_ids=selected_ids)])
```

Идентификаторы должны принадлежать переданному гардеробу. Каждый вариант содержит выбранную вещь, если задан anchor_id. Если подходящих сочетаний нет, верните Result(outfits=[]). См. [контракт](../../packages/contract/ML_API.md) и [OpenAPI](../../packages/contract/openapi.json).

5. Перезапустите сервис. Проверьте [готовность](http://127.0.0.1:8001/health). Когда ready станет true, во втором терминале из корня выполните `ML_URL=http://127.0.0.1:8001 npm start`. Предварительно остановите прежний экземпляр приложения. Для постоянной настройки раскомментируйте ML_URL в корневом .env.
6. При использовании ML_TOKEN передайте одинаковое значение обоим процессам через переменные окружения. Корневой .env автоматически читает только Node.js. Сервис по умолчанию слушает локальный адрес. Подключайте только доверенный сервис, ему передаются фото всего гардероба.

## Проверка и обновление схемы

В активированном окружении из apps/ml выполните

```sh
python3 -m unittest discover -s tests
python3 -c 'from app.main import app; import json; print(json.dumps(app.openapi(),indent=2,ensure_ascii=False))' > ../../packages/contract/openapi.json
```

Тестовый предиктор находится только в tests/test_service.py. После изменения контракта синхронизируйте app/schemas.py, packages/contract и apps/backend/app/stylist.js.
