FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY docker/seed/sample-mflix-movies.json ./docker/seed/sample-mflix-movies.json
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

ENV NODE_ENV=production

EXPOSE 5000

CMD ["node", "dist/index.js"]
