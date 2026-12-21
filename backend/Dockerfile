FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m wardrobe
COPY accounts.py business.py media.py sync_store.py cloud.html main.py db.py alembic.ini ./
COPY migrations migrations
RUN mkdir -p /app/private-images && chown wardrobe /app/private-images
USER wardrobe
CMD ["sh", "-c", "alembic upgrade head && python sync_store.py && exec uvicorn main:app --host 0.0.0.0 --port 8000"]
