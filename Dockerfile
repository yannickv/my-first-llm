FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
EXPOSE 3333
CMD ["node", "ace", "serve", "--hmr"]
