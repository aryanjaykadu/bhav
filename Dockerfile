# Bhav server: API, web app, WhatsApp/IVR/missed-call webhooks, price cards.
FROM python:3.14-slim

# libraqm + fribidi + harfbuzz: correct Devanagari shaping on price cards; Noto fonts for Hindi.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libraqm0 libfribidi0 libharfbuzz0b fonts-noto-core \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && python -c "from PIL import features; assert features.check('raqm'), 'Pillow raqm (Hindi shaping) missing'"

COPY app ./app
COPY collectors ./collectors
COPY static ./static
COPY models ./models
COPY data/processed ./data/processed
COPY data/agm_daily ./data/agm_daily

ENV PYTHONUNBUFFERED=1 \
    BHAV_STATE_DIR=/var/bhav \
    BHAV_REFRESH_HOURS=3
RUN mkdir -p /var/bhav
EXPOSE 8000
HEALTHCHECK --interval=60s --timeout=5s --start-period=90s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/healthz', timeout=4)"
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
