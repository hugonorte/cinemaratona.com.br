<template>
  <!-- Letreiro de cinema antigo (decorativo; texto de cenografia, não traduzido) -->
  <div class="cinema-marquee" aria-hidden="true">
    <div class="cinema-marquee__top">
      CINEMA
    </div>
    <div class="cinema-marquee__sub">
      NOW SHOWING
    </div>
    <div class="cinema-marquee__board">
      <span>SEE YOU AT THE</span>
      <span>MOVIES</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.cinema-marquee {
  @include glass(rgba(12, 10, 14, 0.78), 8px);

  position: relative;
  z-index: 3;
  padding: 12px 18px 10px;
  border: 2px solid rgba(56, 224, 184, 0.65);
  border-radius: 10px;
  box-shadow:
    0 0 24px rgba(56, 224, 184, 0.22),
    0 0 48px rgba(229, 25, 35, 0.28),
    inset 0 0 18px rgba(255, 255, 255, 0.05);
  text-align: center;

  @include mq(md) {
    padding: 16px 26px 14px;
    transform: perspective(600px) rotateY(8deg) rotateX(2deg);
  }

  &__top {
    margin-bottom: 6px;
    color: $red-neon;
    font-family: $font-display;
    font-size: 1.6rem;
    letter-spacing: 0.18em;
    line-height: 1;
    text-shadow:
      0 0 12px rgba(255, 43, 54, 0.85),
      0 0 28px rgba(229, 25, 35, 0.65);

    @include mq(md) {
      font-size: 2.1rem;
    }
  }

  &__sub {
    margin-bottom: 10px;
    color: #e6f9f4;
    font-family: $font-heading;
    font-size: 0.6rem;
    letter-spacing: 0.34em;
    opacity: 0.9;

    @include mq(md) {
      font-size: 0.68rem;
    }
  }

  &__board {
    padding: 8px 14px;
    border: 2px solid #26222b;
    border-radius: 4px;
    background: linear-gradient(180deg, #f3f0e6 0%, #dcd6c6 100%);
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.25);
    color: #161419;
    font-family: $font-display;
    font-size: 1.1rem;
    letter-spacing: 0.08em;
    line-height: 1.15;

    @include mq(md) {
      padding: 10px 18px;
      font-size: 1.35rem;
    }

    span {
      display: block;
      padding-bottom: 2px;
      margin-bottom: 2px;
      border-bottom: 1px solid rgba(22, 20, 25, 0.2);

      &:last-child {
        padding-bottom: 0;
        margin-bottom: 0;
        border-bottom: none;
      }
    }
  }
}
</style>
