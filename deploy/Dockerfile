FROM node:24.24.0-bookworm-slim AS build
WORKDIR /app
COPY package.json ./
COPY scripts/assemble.mjs scripts/assemble.mjs
COPY src/ src/
COPY data/ data/
RUN mkdir worker && node scripts/assemble.mjs

FROM node:24.24.0-bookworm-slim
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/worker/ worker/
COPY src/access.js src/access.js
COPY server/ server/
COPY drizzle/ drizzle/
COPY package.json ./
RUN mkdir /data && chown node:node /data
# The entry point prepares a mounted volume, then drops to UID/GID 1000.
EXPOSE 8080
STOPSIGNAL SIGTERM
CMD ["node", "--no-warnings", "server/index.mjs"]
