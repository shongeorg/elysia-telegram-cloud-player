<script setup>
import { nextTick, ref, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'

const props = defineProps({
  tracks: { type: Array, required: true },
  emptyText: { type: String, default: 'No tracks' },
  queueModeOnPlay: { type: String, default: null }, // 'all' | 'favorites' | null
})

const player = usePlayerStore()
const listEl = ref(null)

function cssEscape(value) {
  if (globalThis.CSS?.escape) return globalThis.CSS.escape(String(value))
  return String(value).replace(/["\\]/g, '\\$&')
}

watch(
  () => player.currentTrackId,
  async (id) => {
    if (!id) return
    await nextTick()
    const el = listEl.value?.querySelector?.(`[data-track-id="${cssEscape(id)}"]`)
    if (!el) return

    // Keep active item visible even with sticky header + fixed bottom player.
    const headerEls = Array.from(document.querySelectorAll('.home__header, .fav__header'))
    const headerHeight = Math.max(
      0,
      ...headerEls.map((h) => Math.ceil(h.getBoundingClientRect().height || 0)),
    )

    const cssOffset = getComputedStyle(document.documentElement).getPropertyValue('--player-offset')
    const playerOffset = Number.parseFloat(cssOffset) || 0
    const safeBottom = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) || 0
    const bottomOffset = playerOffset + safeBottom

    const rect = el.getBoundingClientRect()
    const topLimit = headerHeight + 12
    const bottomLimit = window.innerHeight - bottomOffset - 12

    if (rect.top < topLimit) {
      window.scrollBy({ top: rect.top - topLimit, behavior: 'smooth' })
    } else if (rect.bottom > bottomLimit) {
      window.scrollBy({ top: rect.bottom - bottomLimit, behavior: 'smooth' })
    }
  },
  { flush: 'post' },
)

function onTrackClick(trackId) {
  if (props.queueModeOnPlay && typeof player.setQueueMode === 'function') {
    player.setQueueMode(props.queueModeOnPlay)
  }
  if (player.currentTrackId === trackId) player.togglePlay()
  else player.playTrack(trackId)
}
</script>

<template>
  <ul v-if="tracks.length" ref="listEl" class="track-list">
    <li
      v-for="t in tracks"
      :key="t.id"
      class="track-list__item"
      :data-track-id="t.id"
    >
      <button
        class="track"
        :class="{ 'track--active': player.currentTrackId === t.id }"
        :disabled="!t.url"
        type="button"
        @click="onTrackClick(t.id)"
      >
        <span class="track__left">
          <span class="track__thumb" aria-hidden="true">
            <span class="track__thumbPh" />
          </span>

          <span class="track__titleWrap">
            <span class="track__title">{{ t.title }}</span>
          </span>
        </span>

        <span class="track__right">
          <span v-if="!t.url" class="track__badge">no link</span>

          <button
            v-else
            class="track__fav"
            type="button"
            :aria-label="player.isFavorite(t.id) ? 'Remove from favorites' : 'Add to favorites'"
            @click.stop="player.toggleFavorite(t.id)"
          >
            <svg
              v-if="player.isFavorite(t.id)"
              viewBox="0 0 24 24"
              aria-hidden="true"
              class="track__favIcon"
            >
              <path
                fill="currentColor"
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              />
            </svg>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="track__favIcon">
              <path
                fill="currentColor"
                d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5 18.5 5 20 6.5 20 8.5c0 2.89-3.14 5.74-7.9 10.05z"
              />
            </svg>
          </button>

          <span v-if="t.url" class="track__hint">{{
            player.currentTrackId === t.id && player.isPlaying ? 'Playing' : 'Play'
          }}</span>
        </span>
      </button>
    </li>
  </ul>

  <div v-else class="track-empty">{{ emptyText }}</div>
</template>

<style scoped>
.track-empty {
  padding: 12px 0;
  color: var(--muted);
}

.track-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.track-list__item {
  scroll-margin-bottom: calc(var(--player-offset) + 16px);
}

.track {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.06);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.track:hover:not(:disabled) {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.08);
}

.track:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.track--active {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.14), 0 14px 44px rgba(0, 0, 0, 0.24);
}

.track__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.track__thumb {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.06);
  flex: 0 0 auto;
}

.track__thumbPh {
  width: 100%;
  height: 100%;
  display: block;
  background: radial-gradient(circle at 30% 30%, rgba(124, 92, 255, 0.3), rgba(255, 255, 255, 0.03)),
    radial-gradient(circle at 80% 60%, rgba(255, 92, 199, 0.18), transparent 50%);
}

.track__titleWrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.track__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 650;
}

.track__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
}

.track__fav {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.86);
  border-radius: 999px;
  width: 34px;
  height: 30px;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.track__fav:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.08);
}

.track__favIcon {
  width: 18px;
  height: 18px;
}

.track__badge {
  font-size: 12px;
  color: var(--muted);
}

.track__hint {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
</style>
