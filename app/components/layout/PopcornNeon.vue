<template>
  <!-- Balde de pipoca em neon (decorativo) -->
  <svg class="popcorn-neon" viewBox="0 0 180 210" fill="none" aria-hidden="true">
    <defs>
      <filter id="popcorn-neon-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    <g filter="url(#popcorn-neon-glow)" stroke="#ff3842" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M44 74 C34 62 42 44 56 46 C58 32 76 26 86 36 C94 22 116 24 120 38 C134 36 146 50 138 64 C146 70 144 82 134 84" />
      <path d="M56 54 C62 46 74 48 76 58" />
      <path d="M84 44 C92 38 104 42 104 52" />
      <path d="M110 50 C118 46 128 52 126 62" />
      <path d="M68 68 C74 60 86 60 90 70" />
      <path d="M96 64 C104 58 114 62 114 72" />
      <circle cx="54" cy="68" r="5" />
      <circle cx="128" cy="70" r="5" />
      <path d="M36 82 Q90 92 144 82 L134 184 Q90 194 46 184 Z" />
      <line x1="56" y1="86" x2="62" y2="186" />
      <line x1="74" y1="88" x2="77" y2="188" />
      <line x1="90" y1="89" x2="90" y2="189" />
      <line x1="106" y1="88" x2="103" y2="188" />
      <line x1="124" y1="86" x2="118" y2="186" />
      <ellipse cx="90" cy="196" rx="54" ry="5" stroke-opacity="0.45" />
      <circle cx="34" cy="188" r="4" />
      <circle cx="25" cy="193" r="3" />
      <circle cx="150" cy="190" r="3.5" />
    </g>
  </svg>
</template>

<style lang="scss" scoped>
.popcorn-neon {
  width: 148px;
  height: auto;
  animation: popcorn-neon-pulse 3.6s ease-in-out infinite;

  @include reduced-motion {
    animation: none;
    filter: drop-shadow(0 0 14px rgba(229, 25, 35, 0.5));
  }
}

@keyframes popcorn-neon-pulse {
  0%,
  100% {
    filter: drop-shadow(0 0 14px rgba(229, 25, 35, 0.5));
  }

  50% {
    filter: drop-shadow(0 0 26px rgba(255, 50, 60, 0.85));
  }
}
</style>
