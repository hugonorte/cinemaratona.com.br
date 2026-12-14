# Regras de Frontend e Estilos (Nuxt)

Regra global do frontend do Cinemaratona (`app/`). Vale para qualquer agente ou pessoa que
crie ou altere páginas, componentes ou estilos.

## Estilos: proibido Tailwind

- **Não use Tailwind CSS** em nenhuma forma: nem o pacote `tailwindcss`, nem `@nuxtjs/tailwindcss`,
  nem classes utilitárias no estilo Tailwind (`flex`, `mt-4`, `text-sm`, `bg-red-500`...).
- Também não use outros frameworks/bibliotecas de CSS ou UI (Bootstrap, UnoCSS, Vuetify, Nuxt UI etc.).
- **Todos os estilos são escritos em Sass, com a sintaxe SCSS, em arquivos `.scss`** ou em blocos
  `<style lang="scss" scoped>` dos componentes. Não use CSS puro (`.css`) nem `<style>` sem `lang="scss"`.
- Use os módulos do Sass (`@use` / `@forward`). **Não use `@import`** (descontinuado).
- Classes com nomenclatura **BEM** (`bloco__elemento--modificador`), aninhadas com `&` no SCSS.
  Ex.: `.movie-card`, `.movie-card__title`, `.movie-card--saved`.
- Nada de `style="..."` inline, exceto valores realmente dinâmicos (ex.: largura calculada).

## Design system

- Fonte de verdade visual: `/mnt/sda2/sandbox/cinemaratona/design/cinemaratona-antigravity.html`.
- Tokens (cores, fontes, raios, espaçamentos, transições, breakpoints) ficam em
  `app/assets/scss/abstracts/_tokens.scss` e são expostos também como CSS custom properties
  (`var(--red-primary)` etc.). **Não escreva cores ou fontes “soltas”** nos componentes: use os tokens.
- Mixins e funções em `app/assets/scss/abstracts/` são injetados automaticamente em todo
  `<style lang="scss">` (via `vite.css.preprocessorOptions.scss.additionalData`); não precisa `@use`.
- Estilos globais (reset, base, tipografia, `.container`) ficam em `app/assets/scss/main.scss`.
  Estilo de componente fica no próprio componente, com `scoped`.

## Mobile first

- Escreva o estilo base para telas pequenas e amplie com `@include mq(sm|md|lg|xl)` (que gera
  `@media (min-width: ...)`). **Não use `max-width` em media queries** para layout.
- Alvos de toque com pelo menos 40px; nada de conteúdo que dependa só de `:hover`.
- Respeite `prefers-reduced-motion` em animações (mixin `reduced-motion`).

## Componentes e estado

- Design componentizado: componentes pequenos e reutilizáveis em `app/components/<área>/`
  (`ui/`, `layout/`, `movie/`, `home/`, `auth/`...). Páginas só compõem componentes.
- Ferramentas padrão do Nuxt: `useState`, `useAsyncData`, `useFetch`/`$fetch`, `useHead`,
  `NuxtLink`, `NuxtLayout`, `@nuxtjs/i18n`.
- **Estado global só por composables** (`app/composables/`, com `useState`). Não instale Pinia,
  Vuex ou outra biblioteca de estado.
- Todo texto visível vem do i18n (`i18n/locales/*.json`), nos três idiomas.
- Novos pacotes npm seguem a regra de pacotes aprovados (README, seção "Pacotes aprovados").
