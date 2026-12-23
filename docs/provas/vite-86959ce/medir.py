#!/usr/bin/env python3
"""Execute no diretório contendo base/, nuxt4/ e vite/ após builds."""
import gzip, json, pathlib
for name in ['base','nuxt4','vite']:
    p=pathlib.Path(name); lock=json.loads((p/'package-lock.json').read_text())['packages']; direct=json.loads((p/'package.json').read_text())
    items=[x for k,x in lock.items() if k.startswith('node_modules/')]
    public=p/('dist' if name=='vite' else '.output/public')
    def files(path): return [x for x in path.rglob('*') if x.is_file() and not x.is_symlink()]
    a=files(public)
    print(name, dict(lock=len(items), flag_producao=sum(not x.get('dev') for x in items), diretas=len(direct['dependencies'])+len(direct['devDependencies']), bytes_node_modules=sum(x.stat().st_size for x in files(p/'node_modules')), bytes_publicos=sum(x.stat().st_size for x in a), gzip_js=sum(len(gzip.compress(x.read_bytes(),mtime=0)) for x in a if x.suffix=='.js'), gzip_css=sum(len(gzip.compress(x.read_bytes(),mtime=0)) for x in a if x.suffix=='.css')))
