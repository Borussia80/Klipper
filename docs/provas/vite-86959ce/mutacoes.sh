#!/usr/bin/env bash
# Somente no diretório temporário vite criado por reproduzir.sh.
set -euo pipefail
cd "${1:?informe o diretório temporário vite}"
test "$(node -p "require('./package.json').name")" = klipper-web-spike
FILES=(composables/useApi.ts composables/useBudgetKpis.ts)
for f in "${FILES[@]}"; do cp "$f" "$f.proof-original"; done
restore() { for f in "${FILES[@]}"; do if [[ -f "$f.proof-original" ]]; then mv "$f.proof-original" "$f"; fi; done; }
trap restore EXIT
sed -i 's/renewal ??=/renewal =/' "${FILES[0]}"
if npm test -- composables/__tests__/useApi.test.ts --reporter=json --outputFile=../mutation-session.json; then echo 'Mutação de sessão não detectada' >&2; exit 1; fi
cp "${FILES[0]}.proof-original" "${FILES[0]}"
sed -i 's/allocated - spent/allocated + spent/' "${FILES[1]}"
if npm test -- composables/__tests__/useBudgetKpis.test.ts pages/__tests__/orcamento.test.ts --reporter=json --outputFile=../mutation-finance.json; then echo 'Mutação financeira não detectada' >&2; exit 1; fi
restore
python3 - <<'PY'
import json
for fn, n in [('mutation-session',2),('mutation-finance',3)]:
    j=json.load(open('../'+fn+'.json')); assert j['numFailedTests']==n,(fn,j['numFailedTests'])
    print(fn,n,'falhas esperadas')
PY
npm test
