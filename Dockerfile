FROM node:24-slim AS build
WORKDIR /src
COPY package*.json ./
RUN npm ci
COPY app app
COPY public public
COPY tsconfig.json next.config.mjs ./
ENV NEXT_PUBLIC_SERVER=true
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY api.py .
COPY public/seed.json public/
COPY --from=build /src/out out
USER 10001
CMD ["uvicorn","api:app","--host","0.0.0.0","--port","8317"]
