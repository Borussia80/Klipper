// Só o que o último relatório viu vira proposta de ADR: um finding não visto
// pode já estar corrigido, e a proposta nasceria sobre código que mudou.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'draft-adrs.mjs');

test('--list ignora findings não vistos, resolvidos ou já com ADR', () => {
  const registry = path.join(mkdtempSync(path.join(tmpdir(), 'draft-adrs-')), 'findings.json');
  const f = (id, status, adr = null) => ({ id, status, adr, adr_candidate: true });
  writeFileSync(registry, JSON.stringify({ findings: [
    f('ARCH-001', 'open'), f('ARCH-002', 'not_seen_last_run'), f('ARCH-003', 'resolved'), f('ARCH-004', 'open', 'docs/adrs/x.md'),
  ] }));

  const listed = JSON.parse(execFileSync('node', [SCRIPT, '--list', `--registry=${registry}`], { encoding: 'utf8' }));

  assert.deepEqual(listed.map((e) => e.id), ['ARCH-001']);
});
