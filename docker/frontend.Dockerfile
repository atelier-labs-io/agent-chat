# Imagem de produção do frontend (Kubernetes). As VITE_* entram como build args
# (variáveis do repo no GitHub Actions), no lugar do agent.env do compose.
FROM node:20-alpine AS builder
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
ARG VITE_API_URL=""
ARG VITE_GA_MEASUREMENT_ID=""
ARG VITE_CLARITY_PROJECT_ID=""
RUN printf 'VITE_API_URL=%s\nVITE_GA_MEASUREMENT_ID=%s\nVITE_CLARITY_PROJECT_ID=%s\n' \
      "$VITE_API_URL" "$VITE_GA_MEASUREMENT_ID" "$VITE_CLARITY_PROJECT_ID" > .env \
    && npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY docker/frontend-nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
