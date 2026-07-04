# Meme bot container.
#   docker build -t meme-bot .
#   docker run -d --env-file .env --restart unless-stopped meme-bot
FROM node:24-slim
WORKDIR /app

# install deps (incl. dev — needed to compile TypeScript)
COPY package.json package-lock.json* ./
RUN npm install

# build TypeScript -> dist
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# config comes from env at runtime (.env / Railway variables).
# Optional persistent files can be mounted: characters.json, and settings.json
# (point SETTINGS_FILE at a mounted volume, e.g. SETTINGS_FILE=/data/settings.json).
CMD ["node", "dist/index.js"]
