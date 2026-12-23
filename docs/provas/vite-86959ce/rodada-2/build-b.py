"""Change the build marker and a lazy route in a disposable build only."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
index=root/'index.html'
budget=root/'pages/orcamento.vue'
html=index.read_text()
page=budget.read_text()
assert '</head>' in html and '<h1 style=' in page
index.write_text(html.replace('</head>', '<meta name="proof-build" content="2"></head>'))
budget.write_text(page.replace('<h1 style=', '<h1 data-proof-build="2" style=',1))
