# Painel administrativo: build estático do Vite servido por nginx com headers de segurança.
# VITE_API_URL entra no build (URL pública da API, HTTPS) e vira a origem liberada na CSP.
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
ARG VITE_API_URL
# Origem da API na CSP (connect-src e img-src). Pode ser trocada em tempo de execução.
ENV API_ORIGIN=$VITE_API_URL
COPY nginx/ /etc/nginx/templates/
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
