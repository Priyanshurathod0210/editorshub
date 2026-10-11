# The background worker (watermark renders, portfolio video, retainer queue)
# as a container, for any always-on host (Render, Railway, Fly, a VM). It needs
# no inbound port; if the host sets PORT (a Render web service), it answers
# GET / with a status for health checks and uptime pingers. See docs/WORKER.md.
# Env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY,
# EMAIL_FROM, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_ROOT_DOMAIN, APP_ENCRYPTION_KEY,
# and the four S3_* storage variables (docs/STORAGE.md).
FROM node:22-slim

# System ffmpeg: the Linux ffmpeg-static build has no drawtext filter.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY backend ./backend
COPY tsconfig.json ./

ENV NODE_ENV=production FFMPEG_PATH=/usr/bin/ffmpeg
USER node
CMD ["npm", "run", "worker"]
