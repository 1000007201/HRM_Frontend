# HRM Frontend

React + Vite + TypeScript SPA for the HRM portal.

## Development

```bash
npm install
npm run dev        # http://localhost:5174
```

The Vite dev server proxies `/api` requests to `http://localhost:3000`, so start
the backend on port 3000 first. No CORS needed — everything is same-origin.

To point at a different backend, set `VITE_API_BASE_URL` in `.env`:

```
VITE_API_BASE_URL=http://192.168.1.50:3000/api
```

## Docker image

The image is built by the backend repo's `deploy/build-images.sh`. To build
standalone:

```bash
docker build -t hrm-frontend .
```

This produces a Caddy image serving the SPA from `/srv`. The deploy compose
mounts its own Caddyfile to reverse-proxy both the frontend and backend on a
single origin.
