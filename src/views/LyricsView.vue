<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const containerEl = ref(null)

const currentTrackTitle = computed(() => player.currentTrack?.title || '')

const hasSyncedLyrics = computed(() => {
  const l = player.lyrics
  return Array.isArray(l) && l.length > 0 && l[0]?.time !== null
})

const displayLines = computed(() => {
  const l = player.lyrics
  if (!Array.isArray(l)) return []
  return l.map((line) => line.text)
})

const activeLineIndex = computed(() => {
  if (!hasSyncedLyrics.value) return -1

  const time = player.currentTime
  const lines = player.lyrics

  let idx = -1
  for (let i = lines.length - 1; i >= 0; i--) {
    if (time >= lines[i].time) {
      idx = i
      break
    }
  }
  return idx
})

watch(activeLineIndex, () => {
  scrollToActiveLine()
})

function scrollToActiveLine() {
  const el = containerEl.value
  if (!el) return

  const idx = activeLineIndex.value
  if (idx < 0) return

  const lineEls = el.querySelectorAll('.lyrics__line')
  const target = lineEls[idx]
  if (!target) return

  const containerRect = el.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()

  const topLimit = containerRect.top + 60
  const bottomLimit = containerRect.bottom - 60

  if (targetRect.top < topLimit) {
    el.scrollBy({ top: targetRect.top - topLimit, behavior: 'smooth' })
  } else if (targetRect.bottom > bottomLimit) {
    el.scrollBy({ top: targetRect.bottom - bottomLimit, behavior: 'smooth' })
  }
}
</script>

<template>
  <section class="lyrics">
    <header class="lyrics__header">
      <div>
        <h1 class="lyrics__title">Lyrics</h1>
        <p class="lyrics__subtitle">
          {{ currentTrackTitle ? `Now playing: ${currentTrackTitle}` : 'Start playing a track' }}
        </p>
      </div>

      <div class="lyrics__right">
        <RouterLink class="lyrics__link" to="/favorites">Favorites</RouterLink>
        <RouterLink class="lyrics__link" to="/">All tracks</RouterLink>
      </div>
    </header>

    <div v-if="player.lyricsLoading" class="lyrics__state">Searching lyrics...</div>

    <div v-else-if="!player.currentTrack" class="lyrics__state lyrics__state--muted">
      Play a track to see lyrics
    </div>

    <div v-else-if="!player.lyrics" class="lyrics__state lyrics__state--muted">
      Lyrics not found for this track
    </div>

    <div
      v-else-if="!hasSyncedLyrics"
      ref="containerEl"
      class="lyrics__container lyrics__container--plain"
    >
      <div v-for="(line, i) in displayLines" :key="i" class="lyrics__line">{{ line }}</div>
    </div>

    <div v-else ref="containerEl" class="lyrics__container">
      <div
        v-for="(line, i) in player.lyrics"
        :key="i"
        class="lyrics__line"
        :class="{ 'lyrics__line--active': i === activeLineIndex }"
      >
        {{ line.text }}
      </div>
    </div>
  </section>
</template>

<style scoped>
.lyrics {
  padding: 18px 16px 22px;
}

.lyrics__header {
  position: sticky;
  top: 0;
  z-index: 20;
  margin: 0 0 14px;
  padding: 14px 0 12px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  background: transparent;
  isolation: isolate;
}

.lyrics__header::before {
  content: '';
  position: absolute;
  z-index: -1;
  left: -16px;
  right: -16px;
  top: 0;
  bottom: -12px;
  background: linear-gradient(
    180deg,
    rgba(20, 30, 48, 0.78),
    rgba(20, 30, 48, 0.56) 68%,
    rgba(20, 30, 48, 0)
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}

.lyrics__title {
  font-size: 22px;
  margin: 0 0 6px;
  letter-spacing: 0.2px;
}

.lyrics__subtitle {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.lyrics__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.lyrics__link {
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(124, 92, 255, 0.12);
  border: 1px solid rgba(124, 92, 255, 0.32);
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  text-decoration: none;
  white-space: nowrap;
}

.lyrics__link:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(124, 92, 255, 0.16);
}

.lyrics__state {
  padding: 12px 0;
}

.lyrics__state--muted {
  color: var(--muted);
}

.lyrics__container {
  max-height: calc(100vh - 280px);
  overflow-y: auto;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
}

.lyrics__container--plain {
  white-space: pre-line;
}

.lyrics__line {
  padding: 8px 0;
  font-size: 16px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.5);
  transition: color 0.3s ease, transform 0.3s ease;
}

.lyrics__line--active {
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  transform: translateX(4px);
}

@media (min-width: 920px) {
  .lyrics {
    padding: 8px 4px 12px;
  }
}
</style>
