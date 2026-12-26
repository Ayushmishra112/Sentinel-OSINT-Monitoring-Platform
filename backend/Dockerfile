FROM python:3.12-slim
WORKDIR /app
COPY requirements-run.txt .
RUN pip install --no-cache-dir -r requirements-run.txt
COPY server.py ./
COPY sentinel ./sentinel
RUN useradd --create-home sentinel && mkdir data && chown sentinel data
USER sentinel
EXPOSE 8000
CMD ["sh", "-c", "uvicorn server:app --host 0.0.0.0 --port ${PORT:-8000}"]
