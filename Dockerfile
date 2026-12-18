FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY server.ts tsconfig.json vite.config.ts index.html ./
COPY src/ ./src/
COPY public/mit_logo.webp ./public/mit_logo.webp
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 FPMS_DATA_DIR=/var/lib/fpms
RUN mkdir -p /var/lib/fpms && chown node:node /var/lib/fpms && chmod 700 /var/lib/fpms
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/public/mit_logo.webp ./public/mit_logo.webp
COPY --from=build /app/src/server ./src/server
COPY --from=build /app/src/utils ./src/utils
COPY --from=build /app/src/types ./src/types
COPY package.json tsconfig.json server.ts ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--import", "tsx", "server.ts"]
