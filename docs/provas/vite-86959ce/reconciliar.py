#!/usr/bin/env python3
"""Compare test identities, not only counts. Usage: python3 reconciliar.py base.json vite.json output.tsv"""
import csv, json, sys
from pathlib import Path

def read(path, root):
    report = json.loads(Path(path).read_text())
    result = {}
    for file in report['testResults']:
        name = file['name'].replace('\\', '/')
        if '/' + root + '/' in name:
            name = name.split('/' + root + '/', 1)[1]
        else:
            raise ValueError(f'Unexpected test file path: {name}')
        for test in file['assertionResults']:
            key = (name, test['fullName'])
            assert key not in result, key
            result[key] = test['status']
    return report, result

def reason(key):
    filename, name = key
    if filename.endswith('apiProxyHeaders.test.ts'):
        return ('Porta 2: validar no proxy real x-forwarded-host, x-forwarded-proto e Cookie'
                if 'repassa' in name else 'Porta 2: validar Set-Cookie host-only, Path e continuidade da sessão')
    if filename.endswith('apiRouting.test.ts'):
        if 'rejeita destino' in name:
            return 'Porta 2: HTTPS obrigatório para destino externo; teste antigo de configuração Nitro não executado'
        if 'aceita http' in name:
            return 'Porta 2: permitir HTTP somente no desenvolvimento local; teste Nitro não executado'
        if 'barra final' in name:
            return 'Porta 2: validar normalização da URL upstream'
        if 'sem proxy, respeita' in name:
            return 'Porta 2: decidir configuração explícita da API; variável antiga substituída por VITE_API_BASE_URL'
        if 'sem proxy, aponta' in name:
            return 'Porta 2: verificar proxy de desenvolvimento e fallback de configuração; contrato antigo mudou'
        if 'prevalece' in name:
            return 'Porta 2: validar precedência da configuração e mesma origem'
        if 'sem URL' in name:
            return 'Porta 2: falhar com segurança se destino externo não configurado'
        return 'Porta 2: validar rewrite /api em HTTPS na Vercel e mesma origem'
    raise AssertionError(f'Teste de produto ausente: {key}')

b, base = read(sys.argv[1], 'base')
v, vite = read(sys.argv[2], sys.argv[4] if len(sys.argv)>4 else 'vite')
assert b['numTotalTests']==630 and b['numPassedTests']==630 and len(base)==630
assert v['numTotalTests']==618 and v['numPassedTests']==618 and len(vite)==618
assert not vite.keys()-base.keys()
with open(sys.argv[3], 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n')
    w.writerow(['arquivo','teste','Nuxt3','Vite','destino'])
    for key in sorted(base):
        if key in vite:
            assert base[key]==vite[key]=='passed'
            w.writerow([*key,'passou','passou','Portado; mesmo arquivo e fullName'])
        else:
            w.writerow([*key,'passou','não executado (infra Nitro/h3)',reason(key)])
print(f'{len(base)} identificadores únicos: {len(vite)} passaram em Vite; {len(base)-len(vite)} pendentes de substituição')
