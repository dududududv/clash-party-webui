FROM metacubex/mihomo@sha256:56cc59a16cd78486be9d02b48a3d43ce2581c49e3392f16022ce8b79a6599cfd AS core
FROM node:22-alpine AS build
WORKDIR /app
COPY web/package*.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit
COPY web/ ./
RUN npm run build && chmod -R a+rX dist server.cjs

FROM node:22-alpine
COPY --from=core /mihomo /mihomo
COPY --from=core /root/.config/mihomo/ /geo/
COPY --from=build /app/dist /ui
COPY --from=build /app/server.cjs /server.cjs
ENTRYPOINT ["node","/server.cjs"]
