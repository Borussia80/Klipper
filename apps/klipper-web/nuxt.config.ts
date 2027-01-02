import { resolveApiRouting } from './config/apiRouting'
import { APPLE_TOUCH_ICON, pwaManifest } from './config/pwaManifest'

const apiRouting = resolveApiRouting(process.env)

export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },
  // SPA autenticada: o Nitro continua servindo o app e os plugins de CSP,
  // mas o Vue não é renderizado no servidor.
  ssr: false,
  // O que aparece até o app montar; sem isto, a tela fica vazia.
  spaLoadingTemplate: 'app/spa-loading-template.html',

  runtimeConfig: {
    public: {
      apiBase: apiRouting.apiBase,
      cookieSecure: '',
    },
  },

  // Vazio fora da Vercel; lá encaminha /api/** à API (ver config/apiRouting.ts).
  nitro: { routeRules: apiRouting.routeRules },

  modules: [
    // '@nuxt/image' removido: nenhum <NuxtImg>/<NuxtPicture>/useImage() no app
    // (as 4 tags são <img> HTML puro sobre arquivo estático em public/). O módulo
    // fazia o preset node-server emitir `import 'ipx'`, e o ipx puxa sharp/libvips
    // por download do GitHub releases — que falha no build Docker e derrubava o
    // container em loop de ERR_MODULE_NOT_FOUND.
    '@nuxt/fonts',
    '@nuxt/eslint',
    '@vite-pwa/nuxt',
  ],

  fonts: {
    families: [
      { name: 'Inter', provider: 'google', weights: [400, 500, 600] },
      { name: 'Space Grotesk', provider: 'google', weights: [400, 500, 600, 700] },
    ],
    defaults: {
      preload: true,
    },
  },

  css: ['~/assets/css/tokens.css', '~/assets/css/main.css'],

  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'Klipper — Wealth OS',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        {
          name: 'description',
          content:
            'Seu patrimônio, com clareza. Klipper é um sistema operacional financeiro pessoal: orçamento, investimentos e fluxo de caixa em um só lugar.',
        },
        { name: 'theme-color', content: '#0C1220' },
        { property: 'og:title', content: 'Klipper — Wealth OS' },
        { property: 'og:type', content: 'website' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'Klipper' },
      ],
      link: [{ rel: 'apple-touch-icon', href: APPLE_TOUCH_ICON }],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: pwaManifest,
    workbox: {
      navigateFallback: '/',
      // Com o proxy da Vercel a API mora na mesma origem: uma navegação para
      // /api/* (ex.: link aberto direto) não pode cair no index.html do SPA.
      navigateFallbackDenylist: [/^\/api\//],
      globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
      // SEC-16: /api/v1/* nunca é cacheado pelo Service Worker — são respostas
      // financeiras (saldos, transações, investimentos) e não devem persistir
      // em disco via Cache Storage. Sem regra de runtimeCaching, o workbox não
      // intercepta essas requisições; elas seguem direto pra rede.
      runtimeCaching: [],
    },
  },

})
