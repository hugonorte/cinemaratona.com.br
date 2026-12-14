<template>
  <!-- Silhuetas da plateia em poltronas vermelhas (decorativo) -->
  <svg viewBox="0 0 600 130" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="audience-seat" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3a1014" />
        <stop offset="100%" stop-color="#070608" />
      </linearGradient>
      <linearGradient id="audience-rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff8c42" stop-opacity="0.55" />
        <stop offset="100%" stop-color="#0b0709" stop-opacity="0" />
      </linearGradient>
    </defs>
    <rect x="20" y="75" width="76" height="55" rx="14" fill="url(#audience-seat)" />
    <rect x="112" y="70" width="84" height="60" rx="16" fill="url(#audience-seat)" />
    <rect x="212" y="68" width="90" height="62" rx="16" fill="url(#audience-seat)" />
    <rect x="318" y="72" width="86" height="58" rx="16" fill="url(#audience-seat)" />
    <rect x="420" y="70" width="88" height="60" rx="16" fill="url(#audience-seat)" />
    <rect x="520" y="78" width="72" height="52" rx="14" fill="url(#audience-seat)" />
    <circle cx="58" cy="48" r="22" fill="#0d080a" stroke="url(#audience-rim)" stroke-width="2" />
    <path d="M10 130C12 90 30 74 58 74C86 74 104 90 108 130H10Z" fill="#0d080a" stroke="url(#audience-rim)" stroke-width="1.5" />
    <circle cx="154" cy="42" r="24" fill="#0a0709" stroke="url(#audience-rim)" stroke-width="2.2" />
    <path d="M100 130C106 86 126 68 154 68C184 68 204 86 210 130H100Z" fill="#0a0709" stroke="url(#audience-rim)" stroke-width="1.8" />
    <circle cx="258" cy="52" r="21" fill="#0d080a" stroke="url(#audience-rim)" stroke-width="2" />
    <path d="M210 130C214 94 232 78 258 78C284 78 302 94 306 130H210Z" fill="#0d080a" stroke="url(#audience-rim)" stroke-width="1.5" />
    <circle cx="362" cy="46" r="23" fill="#0b0709" stroke="url(#audience-rim)" stroke-width="2" />
    <path d="M310 130C316 88 336 72 362 72C390 72 410 88 416 130H310Z" fill="#0b0709" stroke="url(#audience-rim)" stroke-width="1.6" />
    <circle cx="468" cy="44" r="24" fill="#0c080a" stroke="url(#audience-rim)" stroke-width="2.2" />
    <path d="M414 130C420 86 440 70 468 70C498 70 518 86 524 130H414Z" fill="#0c080a" stroke="url(#audience-rim)" stroke-width="1.8" />
    <path d="M18 118H106M116 118H206M216 118H306M318 118H408M420 118H514" stroke="#8a1218" stroke-width="3" stroke-linecap="round" opacity="0.65" />
  </svg>
</template>
