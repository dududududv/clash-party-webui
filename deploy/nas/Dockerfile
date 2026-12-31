FROM node:22-alpine AS build
WORKDIR /app
COPY web/package*.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit
COPY web/ ./
RUN npm run build && chmod -R a+rX dist

FROM metacubex/mihomo@sha256:56cc59a16cd78486be9d02b48a3d43ce2581c49e3392f16022ce8b79a6599cfd
COPY --from=build /app/dist /ui
ENTRYPOINT ["/mihomo","-d","/data","-f","/data/config.yaml","-ext-ui","/ui"]
