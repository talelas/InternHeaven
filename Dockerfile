# syntax=docker/dockerfile:1
# CV Pipeline v1.2.0 — single-image web app (FastAPI serves API + built frontend)

# ---------------------------------------------------------------- frontend build
FROM node:22-alpine AS frontend
WORKDIR /build
COPY src/frontend/package.json src/frontend/package-lock.json ./
RUN npm ci
COPY src/frontend/ ./
RUN npm run build

# ---------------------------------------------------------------------- runtime
FROM python:3.13-slim AS runtime

ARG TYPST_VERSION=0.15.1

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    HOST=0.0.0.0 \
    OUTPUT_DIR=/data/output \
    OUTPUT_DIR_PATH=/data/output \
    JOBS_DIR=/data/jobs \
    JOBS_DIR_PATH=/data/jobs \
    REFERENCE_LOG_PATH=/data/reference/PROJECT_REFERENCE_LOG.md \
    TRACKER_FILE=/data/tracker.xlsx

WORKDIR /app

# System deps + Typst (pinned release binary)
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates xz-utils libatomic1 \
 && curl -fsSL "https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/typst-x86_64-unknown-linux-musl.tar.xz" -o /tmp/typst.tar.xz \
 && tar -xJf /tmp/typst.tar.xz -C /tmp \
 && cp "/tmp/typst-x86_64-unknown-linux-musl/typst" /usr/local/bin/typst \
 && chmod +x /usr/local/bin/typst \
 && rm -rf /tmp/typst.tar.xz /tmp/typst-x86_64-unknown-linux-musl \
 && typst --version \
 && rm -rf /var/lib/apt/lists/*

# Tectonic (LaTeX -> PDF for the /latex page)
ARG TECTONIC_VERSION=0.17.0
RUN curl -fsSL "https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic@${TECTONIC_VERSION}/tectonic-${TECTONIC_VERSION}-x86_64-unknown-linux-musl.tar.gz" -o /tmp/tectonic.tar.gz \
 && tar -xzf /tmp/tectonic.tar.gz -C /tmp \
 && cp /tmp/tectonic /usr/local/bin/tectonic \
 && chmod +x /usr/local/bin/tectonic \
 && rm -rf /tmp/tectonic.tar.gz \
 && tectonic --version

# Python deps + Playwright Chromium (with OS libraries)
COPY python/requirements.txt ./python/requirements.txt
RUN pip install -r python/requirements.txt
RUN playwright install --with-deps chromium

# App code + built frontend (vite outDir ../dist -> /dist in frontend stage)
COPY python/ ./python/
COPY templates/ ./templates/
COPY --from=frontend /dist /app/src/dist

# Data volume mount point (tracker.xlsx, output/, jobs/, reference log)
RUN mkdir -p /data/output /data/jobs /data/reference \
 && groupadd -g 10001 appuser \
 && useradd -u 10001 -g appuser -m appuser \
 && chown -R appuser:appuser /app /data
USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=5)"

CMD ["python", "python/server.py"]
