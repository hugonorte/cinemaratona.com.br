import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './layers/api/server/lib/locale.ts'

/**
 * CSP em modo enforcing: libera o próprio site, Google Fonts, imagens do TMDB e Cloudflare Web Analytics.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://image.tmdb.org",
  "connect-src 'self' https://cloudflareinsights.com https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

/** Headers de segurança do site inteiro (somados aos de cada rota, ex.: no-store da API). */
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'content-security-policy': CSP,
  // HSTS é gerenciado na Cloudflare (SSL/TLS → Edge Certificates → HSTS).
}

// App Nuxt único: frontend em app/ e API GraphQL na camada layers/api (registrada
// automaticamente pelo Nuxt a partir do diretório layers/).
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },

  modules: ['@nuxtjs/i18n'],

  app: {
    head: {
      htmlAttrs: { lang: DEFAULT_LOCALE },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#070608' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600;700&family=Montserrat:wght@600;700;800&display=swap',
        },
      ],
    },
  },

  // Componentes organizados por área (ui/, layout/, movie/...) mas usados pelo nome do arquivo.
  components: [{ path: '~/components', pathPrefix: false }],

  // Estilos: somente Sass/SCSS, sem Tailwind (.agents/rules/frontend-styles.md).
  css: ['~/assets/scss/main.scss'],
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          // Tokens e mixins disponíveis em todo <style lang="scss"> sem @use manual.
          additionalData: '@use "~/assets/scss/abstracts" as *;\n',
        },
      },
    },
  },

  nitro: {
    routeRules: {
      '/**': { headers: SECURITY_HEADERS },
    },
  },

  runtimeConfig: {
    public: {
      // CDN de imagens do TMDB; a API devolve só o caminho relativo (ex.: /abc.jpg).
      tmdbImageBase: 'https://image.tmdb.org/t/p',
      // Chave pública do Cloudflare Turnstile (NUXT_PUBLIC_TURNSTILE_SITE_KEY).
      turnstileSiteKey: '',
    },
  },

  i18n: {
    // Uma única fonte para os idiomas: as constantes de lib/locale.ts (seção 8.1).
    locales: SUPPORTED_LOCALES.map(code => ({ code, language: code, file: `${code}.json` })),
    defaultLocale: DEFAULT_LOCALE,
    strategy: 'prefix_except_default',
    // Base dos links canonical/hreflang (SEO). Sobrescreva em runtime com NUXT_PUBLIC_I18N_BASE_URL.
    baseUrl: 'https://cinemaratona.com.br',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_locale',
      redirectOn: 'root',
    },
  },

  typescript: {
    strict: true,
  },
})
