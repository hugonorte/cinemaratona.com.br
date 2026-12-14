<script setup lang="ts">
/** Avatar com as iniciais do nome (a API ainda não tem foto de perfil). */
const props = withDefaults(defineProps<{
  name: string
  size?: number
  /** Ocupa 100% do contêiner (o pai define tamanho e fonte). */
  fill?: boolean
}>(), { size: 54, fill: false })

const sizeStyle = computed(() =>
  props.fill ? undefined : { width: `${props.size}px`, height: `${props.size}px`, fontSize: `${props.size * 0.36}px` },
)
const letters = computed(() => initials(props.name))
</script>

<template>
  <span class="user-avatar" :class="{ 'user-avatar--fill': fill }" :style="sizeStyle" aria-hidden="true">
    {{ letters }}
  </span>
</template>

<style lang="scss" scoped>
.user-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.16);
  background: linear-gradient(135deg, $red-dark 0%, #1d1924 100%);
  color: $white;
  font-family: $font-heading;
  font-weight: 700;
  letter-spacing: 0.04em;

  &--fill {
    width: 100%;
    height: 100%;
  }
}
</style>
