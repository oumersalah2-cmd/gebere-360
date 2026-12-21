FROM node:24-bookworm-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/api/package*.json ./apps/api/
COPY apps/web/package*.json ./apps/web/
RUN ONNXRUNTIME_NODE_INSTALL=skip npm ci --workspace=apps/api --workspace=packages/shared
RUN mkdir -p apps/api/node_modules packages/shared/node_modules
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN npm run build --workspace=packages/shared
RUN npm run build:api
# Pin and integrity-check the CPU model. Never download weights during a diagnosis.
RUN node -e "fetch('https://huggingface.co/onnx-community/mobilenet_v2_1.0_224-plant-disease-identification-ONNX/resolve/95110a1ffcc188d1b5a36524d52e303e40c2403d/onnx/model.onnx').then(async r=>{if(!r.ok)throw Error(r.status);require('fs').writeFileSync('/app/maize.onnx',Buffer.from(await r.arrayBuffer()))})" \
 && echo "c209f96f0a87a265b0ff6765c2e84d48038a7d8b8692d7629445b4513c344eb7  /app/maize.onnx" | sha256sum -c -
RUN MAIZE_MODEL_PATH=/app/maize.onnx node --test apps/api/src/tests/maize-model.test.cjs

FROM node:24-bookworm-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app
ENV NODE_ENV=production MAIZE_MODEL_PATH=/app/maize.onnx
COPY --from=builder /app/maize.onnx ./maize.onnx
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/maize-references ./apps/api/maize-references
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
RUN node -e "require('./apps/api/dist/modules/crop-health/maize-classifier').assessMaize('Maize','data:image/jpeg;base64,'+require('fs').readFileSync('apps/api/maize-references/Common1.jpg','base64')).then(r=>{if(r?.diseaseName!=='Common rust')throw Error('Maize model smoke test failed')})"
EXPOSE 5000
USER node
CMD ["node", "apps/api/dist/server.js"]
