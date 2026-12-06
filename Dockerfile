# Stage 1: install all dependencies (dev deps needed for the build)
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Stage 2: build the application
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN node ace build

# Stage 3: production image with production dependencies only
FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/build ./build
WORKDIR /app/build
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

EXPOSE 3333
CMD ["node", "bin/server.js"]
