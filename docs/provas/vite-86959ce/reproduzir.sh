#!/usr/bin/env bash
# Executar da branch da prova; nenhum arquivo da main é modificado.
set -euo pipefail
E="$(cd "$(dirname "$0")" && pwd)"
REPO="$(git -C "$E" rev-parse --show-toplevel)"
REF=86959ce676a8ad9dddef6f1010a9451131db072b
WORK="$(mktemp -d)"
echo "Artefatos da execução: $WORK"
node --version; npm --version
mkdir "$WORK/source"
git -C "$REPO" archive "$REF" apps/klipper-web | tar -x -C "$WORK/source"
cp -a "$WORK/source/apps/klipper-web" "$WORK/base"
(cd "$WORK/source"; git apply --check "$E/vite.patch"; git apply "$E/vite.patch"; git apply --check "$E/rodada-2/pwa.patch"; git apply "$E/rodada-2/pwa.patch")
mv "$WORK/source/apps/klipper-web" "$WORK/vite"
gzip -dc "$E/package-lock.vite.json.gz" > "$WORK/vite/package-lock.json"
# A baseline não recebe modificação; nenhum endpoint real pode ser chamado.
export KLIPPER_API_PROXY_TARGET=http://127.0.0.1:4010
export NUXT_PUBLIC_API_URL=http://127.0.0.1:4010
export VITE_API_BASE_URL=''
(cd "$WORK/base"; npm ci --no-audit --no-fund; npx nuxt prepare; npm test -- --reporter=json --outputFile="$WORK/base.json"; npm run build)
mkdir -p "$WORK/vite/public/_fonts"
cp "$WORK/base/.output/public/_fonts/"*.woff2 "$WORK/vite/public/_fonts/"
(cd "$WORK/vite/public/_fonts"; sha256sum -c "$E/fonts.sha256")
(cd "$WORK/vite"; npm ci --no-audit --no-fund; npm test -- --reporter=json --outputFile="$WORK/vite.json"; npm test -- --reporter=json --outputFile="$WORK/vite-repeat.json"; npm run lint; npm run typecheck; npm run build)
python3 "$E/reconciliar.py" "$WORK/base.json" "$WORK/vite.json" "$WORK/reconciliacao.tsv"
cmp "$E/reconciliacao-630.tsv" "$WORK/reconciliacao.tsv"
python3 "$E/reconciliar.py" "$WORK/base.json" "$WORK/vite-repeat.json" "$WORK/reconciliacao-repeat.tsv"
cmp "$E/reconciliacao-630.tsv" "$WORK/reconciliacao-repeat.tsv"
# Build B realmente altera o chunk preguiçoso de Orçamento; só nesta cópia.
cp "$WORK/vite/index.html" "$WORK/index.original"
cp "$WORK/vite/pages/orcamento.vue" "$WORK/orcamento.original"
python3 "$E/rodada-2/build-b.py" "$WORK/vite"
mv "$WORK/vite/dist" "$WORK/dist-a"
(cd "$WORK/vite"; npm run build)
mv "$WORK/vite/dist" "$WORK/dist-b"
mv "$WORK/dist-a" "$WORK/vite/dist"
cp "$WORK/index.original" "$WORK/vite/index.html"
cp "$WORK/orcamento.original" "$WORK/vite/pages/orcamento.vue"
cp "$E/test-host.mjs" "$E/gate1-browser.mjs" "$WORK/"
cp "$E/mobile-spike.mjs" "$WORK/base/e2e/"
if [[ -z "${CHROMIUM:-}" ]]; then (cd "$WORK/vite"; npx playwright install chromium); fi
cd "$WORK"
node test-host.mjs > host.log 2>&1 &
HOST=$!
trap 'kill "$HOST" 2>/dev/null || true' EXIT
for i in $(seq 1 40); do if curl -fsS http://127.0.0.1:4010/__test/reset >/dev/null 2>&1; then break; fi; sleep .25; done
node gate1-browser.mjs | tee browser.log
curl -fsS http://127.0.0.1:4010/__test/reset >/dev/null
CHROMIUM_EXECUTABLE="${CHROMIUM:-}" BASE_URL=http://127.0.0.1:4104 node base/e2e/mobile-spike.mjs | tee mobile.log
echo "Resultados em $WORK"
