<script setup lang="ts">
/**
 * Hero faceplate do dashboard (direção náutica premium).
 * Instrumento primário: resultado do mês, com moldura, gradiente e barra
 * de faixa — nunca um número solto no vazio.
 * As pernas são as parcelas que compõem o número grande (entradas e saídas):
 * dois valores em mono, que se leem de relance, no lugar de uma frase.
 */
export interface ReadoutLeg {
  label: string
  value: string
  tone?: 'ok' | 'sea'
}
const props = withDefaults(defineProps<{
  label: string
  netValue: number
  formattedValue: string
  spentRatio: number | null
  legs?: ReadoutLeg[]
  compact?: boolean
  showBar?: boolean
  ratioBasis?: 'income' | 'budget'
}>(), {
  compact: false,
  showBar: true,
  ratioBasis: 'income',
})

const hasRatio = computed(() => props.spentRatio !== null)
const pct = computed(() => Math.round(Math.min(1, Math.max(0, props.spentRatio ?? 0)) * 100))
const isOver = computed(() => (props.spentRatio ?? 0) > 1)
const scaleLabel = computed(() =>
  props.ratioBasis === 'budget'
    ? (isOver.value ? 'Limite excedido' : 'Dentro do limite')
    : (isOver.value ? 'Saídas já superam entradas do ciclo' : 'Dentro da faixa do ciclo')
)
</script>

<template>
  <div class="hero" :class="{ compact }">
    <div class="hero-lbl">{{ label }}</div>
    <div class="hero-row">
      <div class="hero-num mono" :class="netValue < 0 ? 'neg' : 'pos'">{{ formattedValue }}</div>
      <div v-if="legs?.length" class="hero-legs">
        <div v-for="leg in legs" :key="leg.label" data-testid="readout-leg" class="hero-leg">
          <div class="leg-lbl">{{ leg.label }}</div>
          <div class="leg-val mono" :class="leg.tone">{{ leg.value }}</div>
        </div>
      </div>
    </div>
    <template v-if="showBar">
      <div v-if="!hasRatio" data-testid="readout-no-budget" class="hero-no-budget">
        {{ ratioBasis === 'budget' ? 'Sem orçamento definido' : 'Sem renda registrada' }}
      </div>
      <template v-else>
        <div class="hero-bar" role="presentation">
          <div
            data-testid="readout-bar"
            class="fill"
            :class="{ over: isOver }"
            :style="{ width: pct + '%' }"
          ></div>
        </div>
        <div class="hero-scale">
          <span>{{ scaleLabel }}</span>
          <span class="mono">{{ Math.round((spentRatio ?? 0) * 100) }}% {{ ratioBasis === 'budget' ? 'do limite' : 'da renda' }}</span>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.hero {
  background: linear-gradient(160deg, #13202E, #0E1622);
  border: 1px solid var(--bd-hi);
  border-radius: var(--r);
  padding: 26px 28px;
  position: relative;
  overflow: hidden;
}
.hero::after {
  content: '';
  position: absolute; top: -40%; right: -10%; width: 340px; height: 340px;
  background: radial-gradient(circle, rgba(217,168,92,0.10), transparent 62%);
  pointer-events: none;
}
.hero-lbl {
  font-size: 12px; color: var(--t3); text-transform: uppercase;
  letter-spacing: .09em; font-weight: 600;
}
.hero-row { display: flex; align-items: flex-end; gap: 20px; margin-top: 8px; flex-wrap: wrap; }
.hero-num { font-size: clamp(36px, 6vw, 52px); font-weight: 600; line-height: 1; }
.hero-num.pos { color: var(--ok); }
.hero-num.neg { color: var(--alert); }
.hero-legs { display: flex; gap: 22px; padding-bottom: 4px; }
.hero-leg + .hero-leg { border-left: 1px solid var(--bd); padding-left: 22px; }
.leg-lbl { font-size: 11px; color: var(--t3); margin-bottom: 3px; }
.leg-val { font-size: 17px; font-weight: 600; color: var(--t1); }
.leg-val.ok { color: var(--ok); }
.leg-val.sea { color: var(--sea); }
.hero-bar {
  margin-top: 20px; height: 8px; border-radius: 5px;
  background: #0A121C; border: 1px solid var(--bd); overflow: hidden; display: flex;
}
.hero-bar .fill { height: 100%; background: linear-gradient(90deg, var(--brass), #C7954C); }
.hero-bar .fill.over { background: linear-gradient(90deg, var(--warn), var(--alert)); }
.hero-scale {
  display: flex; justify-content: space-between; margin-top: 7px;
  font-size: 11.5px; color: var(--t3);
}
.hero-no-budget {
  margin-top: 20px; font-size: 11.5px; color: var(--t3);
}
.hero.compact { padding: 14px 16px; }
.hero.compact .hero-num { font-size: clamp(20px, 3vw, 26px); }
</style>
