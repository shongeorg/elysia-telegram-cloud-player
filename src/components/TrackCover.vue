<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  track: { type: Object, default: null },
  size: { type: Number, default: null },
})

const failed = ref(false)

watch(
  () => props.track?.coverUrl,
  () => {
    failed.value = false
  },
)

const src = computed(() => (props.track?.coverUrl && !failed.value ? props.track.coverUrl : null))

const initial = computed(() => {
  const source = props.track?.title || props.track?.fileName || ''
  const letter = String(source).trim().charAt(0)
  return letter ? letter.toUpperCase() : '♪'
})

const hue = computed(() => {
  if (!props.track) return 262
  const key = String(props.track.id || props.track.title || '')
  let hash = 0
  for (let index = 0; index < key.length; index++) {
    hash = (hash * 31 + key.charCodeAt(index)) % 360
  }
  return hash
})

const style = computed(() => {
  const values = { '--cover-hue': String(hue.value) }
  if (props.size) values['--cover-size'] = `${props.size}px`
  return values
})
</script>

<template>
  <span class="cover" :style="style" aria-hidden="true">
    <img
      v-if="src"
      class="cover__img"
      :src="src"
      alt=""
      loading="lazy"
      decoding="async"
      @error="failed = true"
    />
    <svg v-else class="cover__fallback" viewBox="0 0 100 100" aria-hidden="true">
      <text
        x="50"
        y="50"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="44"
        font-weight="800"
        fill="rgba(255, 255, 255, 0.92)"
      >
        {{ initial }}
      </text>
    </svg>
  </span>
</template>

<style scoped>
.cover {
  display: grid;
  place-items: center;
  width: var(--cover-size, 44px);
  aspect-ratio: 1;
  height: auto;
  border-radius: var(--cover-radius, 12px);
  overflow: hidden;
  flex: 0 0 auto;
  background: linear-gradient(
    135deg,
    hsl(var(--cover-hue, 260) 70% 52%),
    hsl(calc(var(--cover-hue, 260) + 45) 65% 38%)
  );
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}

.cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover__fallback {
  width: 100%;
  height: 100%;
  display: block;
  text-transform: uppercase;
}
</style>
