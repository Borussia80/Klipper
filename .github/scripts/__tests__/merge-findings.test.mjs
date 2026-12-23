// Cobre a deduplicação por natural_key (PIPE-5): o mesmo defeito visto por dois
// agentes tem que reencontrar UM ID permanente, e um ID já comunicado não pode
// virar órfão nem ser reutilizado por um finding novo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'merge-findings.mjs');

function runMerge({ runFindings, registryFindings, agents = ['architecture', 'security', 'finance'], commit = 'aaa111', date = '2026-09-18T00:00:00.000Z' }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'merge-findings-'));
  const runPath = path.join(dir, 'run.json');
  const registryPath = path.join(dir, 'findings.json');
  writeFileSync(runPath, JSON.stringify({
    meta: { date, commit, branch: 'main' },
    sections: agents.map((agent) => ({ agent })),
    findings: runFindings,
  }));
  writeFileSync(registryPath, JSON.stringify({ schema_version: '1.0.0', findings: registryFindings }));
  execFileSync('node', [SCRIPT, runPath, registryPath], { stdio: 'pipe' });
  return {
    registry: JSON.parse(readFileSync(registryPath, 'utf8')),
    run: JSON.parse(readFileSync(runPath, 'utf8')),
  };
}

function finding(overrides = {}) {
  return {
    category: 'finance',
    natural_key: 'some-defect',
    severity: 'medium',
    description: 'descrição',
    recommendation: 'recomendação',
    impact: 5,
    frequency: 5,
    reach: 5,
    effort: 2,
    priority_score: 30,
    adr_candidate: false,
    ...overrides,
  };
}

function registryEntry(overrides = {}) {
  return {
    id: 'FIN-001',
    category: 'finance',
    natural_key: 'some-defect',
    status: 'open',
    component: null,
    adr: null,
    first_seen: { commit: 'old000', branch: 'main', date: '2026-09-01T00:00:00.000Z' },
    last_seen: { commit: 'old000', branch: 'main', date: '2026-09-01T00:00:00.000Z' },
    occurrences: 3,
    severity_history: [{ date: '2026-09-01T00:00:00.000Z', commit: 'old000', severity: 'medium' }],
    ...overrides,
  };
}

test('reencontra o ID permanente mesmo quando o defeito muda de categoria', () => {
  const { registry, run } = runMerge({
    registryFindings: [registryEntry({ id: 'ARCH-003', category: 'architecture' })],
    runFindings: [finding({ category: 'finance' })],
  });

  assert.equal(registry.findings.length, 1, 'não deve criar um segundo ID para a mesma chave');
  assert.equal(registry.findings[0].id, 'ARCH-003');
  assert.equal(run.findings[0].id, 'ARCH-003');
  assert.equal(registry.findings[0].occurrences, 4);
});

test('absorve um par duplicado pré-existente mantendo o ID mais antigo', () => {
  const { registry } = runMerge({
    registryFindings: [
      registryEntry({ id: 'ARCH-003', category: 'architecture', occurrences: 5 }),
      registryEntry({
        id: 'FIN-006',
        category: 'finance',
        occurrences: 2,
        first_seen: { commit: 'new000', branch: 'main', date: '2026-09-10T00:00:00.000Z' },
      }),
    ],
    runFindings: [finding({ category: 'architecture' })],
  });

  assert.equal(registry.findings.length, 1);
  const [entry] = registry.findings;
  assert.equal(entry.id, 'ARCH-003', 'sobrevive o first_seen mais antigo');
  assert.deepEqual(entry.merged_from, ['FIN-006'], 'o ID absorvido fica rastreável');
  assert.equal(entry.occurrences, 6, 'herda a maior contagem (5) e soma a execução atual');
});

// Com três entradas na mesma chave, a ordem do array decide quantas trocas de
// vencedor acontecem. Fora de ordem cronológica, cada troca é uma chance de
// perder quem já havia sido absorvido — nenhum ID pode sair do registro sem
// ficar rastreável em merged_from.
test('não perde ID quando três entradas colidem fora de ordem de first_seen', () => {
  const { registry } = runMerge({
    registryFindings: [
      registryEntry({ id: 'ARCH-003', category: 'architecture', occurrences: 4, first_seen: { commit: 'c', branch: 'main', date: '2026-09-10T00:00:00.000Z' } }),
      registryEntry({ id: 'FIN-006', category: 'finance', occurrences: 2, first_seen: { commit: 'a', branch: 'main', date: '2026-09-05T00:00:00.000Z' } }),
      registryEntry({ id: 'SEC-009', category: 'security', occurrences: 7, first_seen: { commit: 'b', branch: 'main', date: '2026-09-01T00:00:00.000Z' } }),
    ],
    runFindings: [finding({ category: 'security' })],
  });

  assert.equal(registry.findings.length, 1);
  const [entry] = registry.findings;
  assert.equal(entry.id, 'SEC-009', 'sobrevive o first_seen mais antigo');
  assert.deepEqual([...entry.merged_from].sort(), ['ARCH-003', 'FIN-006'], 'os dois absorvidos ficam rastreáveis');
  assert.equal(entry.occurrences, 8, 'herda a maior contagem (7) e soma a execução atual');
});

test('não reutiliza o número de um ID absorvido num finding novo', () => {
  const { registry } = runMerge({
    registryFindings: [
      registryEntry({ id: 'FIN-005', natural_key: 'defect-a', occurrences: 1 }),
      registryEntry({
        id: 'FIN-006',
        natural_key: 'defect-a',
        occurrences: 1,
        first_seen: { commit: 'new000', branch: 'main', date: '2026-09-10T00:00:00.000Z' },
      }),
    ],
    runFindings: [finding({ natural_key: 'defect-a' }), finding({ natural_key: 'defect-novo' })],
  });

  const ids = registry.findings.map((f) => f.id).sort();
  assert.deepEqual(ids, ['FIN-005', 'FIN-007'], 'FIN-006 foi absorvido e não pode ser reemitido');
});

// Os agentes não são determinísticos: sumir do relatório não prova correção.
test('ausência repetida nunca encerra o finding', () => {
  let entry = registryEntry({ natural_key: 'defect-sumido' });
  for (let i = 0; i < 3; i += 1) {
    [entry] = runMerge({ registryFindings: [entry], runFindings: [] }).registry.findings;
    assert.equal(entry.status, 'not_seen_last_run');
  }
});

for (const [caso, agents] of [
  ['modo Fast, sem runtime nem ux', ['architecture', 'security', 'finance']],
  ['execução parcial, só com segurança', ['security']],
]) {
  test(`não marca como não visto o que nenhum analista procurou: ${caso}`, () => {
    const { registry } = runMerge({
      agents,
      registryFindings: [
        registryEntry({ id: 'UX-001', category: 'ux', natural_key: 'defect-ux' }),
        registryEntry({ id: 'SEC-001', category: 'security', natural_key: 'defect-sec' }),
      ],
      runFindings: [],
    });
    assert.deepEqual(registry.findings.map((f) => f.status), ['open', 'not_seen_last_run']);
  });
}

test('modo Deep procura em todas as categorias', () => {
  const { registry } = runMerge({
    agents: ['architecture', 'security', 'finance', 'runtime', 'ux'],
    registryFindings: [registryEntry({ id: 'UX-001', category: 'ux' })],
    runFindings: [],
  });
  assert.equal(registry.findings[0].status, 'not_seen_last_run');
});

test('resolvido só permanece com evidência em resolution', () => {
  const { registry } = runMerge({
    registryFindings: [
      registryEntry({ id: 'FIN-001', natural_key: 'com-evidencia', status: 'resolved', resolution: '#283: spec budgets_spec.rb' }),
      registryEntry({ id: 'FIN-002', natural_key: 'sem-evidencia', status: 'resolved' }),
    ],
    runFindings: [],
  });
  assert.deepEqual(registry.findings.map((f) => f.status), ['resolved', 'not_seen_last_run']);
  assert.equal(registry.findings[0].resolution, '#283: spec budgets_spec.rb');
});

test('resolvido que reaparece volta a aberto', () => {
  const { registry } = runMerge({
    registryFindings: [registryEntry({ status: 'resolved', resolution: '#1' })],
    runFindings: [finding()],
  });
  assert.equal(registry.findings[0].status, 'open');
});
