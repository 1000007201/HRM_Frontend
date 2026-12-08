FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
# A mounted Caddyfile from the deploy compose overrides this default.
COPY <<'EOF' /etc/caddy/Caddyfile
:80 {
	root * /srv
	file_server
	try_files {path} /index.html
}
EOF
