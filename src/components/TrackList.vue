<script setup>
import { nextTick, ref, watch } from 'vue'
import TrackCover from '@/components/TrackCover.vue'
import { formatTime } from '@/lib/format'
import { usePlayerStore } from '@/stores/player'

const props = defineProps({
  tracks: { type: Array, required: true },
  emptyText: { type: String, default: 'No tracks' },
  queueModeOnPlay: { type: String, default: null },
})

const player = usePlayerStore()
const listEl = ref(null)

function cssEscape(value) {
  if (globalThis.CSS?.escape) return globalThis.CSS.escape(String(value))
  return String(value).replace(/["\\]/g, '\\$&')
}

function subtitle(track) {
  const parts = [track.artist, track.album, track.year].filter(Boolean)
  if (parts.length > 0) return parts.join(' · ')
  return track.fileName || ''
}

watch(
  () => player.currentTrackId,
  async (id) => {
    if (!id) return
    await nextTick()
    const element = listEl.value?.querySelector?.(`[data-track-id="${cssEscape(id)}"]`)
    if (!element) return

    const headerEls = Array.from(document.querySelectorAll('.home__header, .fav__header'))
    const headerHeight = Math.max(
      0,
      ...headerEls.map((header) => Math.ceil(header.getBoundingClientRect().height || 0)),
    )

    const cssOffset = getComputedStyle(document.documentElement).getPropertyValue('--player-offset')
    const playerOffset = Number.parseFloat(cssOffset) || 0
    const safeBottom =
      Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) ||
      0
    const bottomOffset = playerOffset + safeBottom

    const rect = element.getBoundingClientRect()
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
  if (props.queueModeOnPlay) player.setQueueMode(props.queueModeOnPlay)
  if (player.currentTrackId === trackId) player.togglePlay()
  else player.playTrack(trackId)
}
</script>

<template>
  <ul v-if="tracks.length" ref="listEl" class="track-list">
    <li v-for="track in tracks" :key="track.id" class="track-list__item" :data-track-id="track.id">
      <div class="track" :class="{ 'track--active': player.currentTrackId === track.id }">
        <button
          class="track__main"
          type="button"
          :disabled="!track.url"
          :aria-label="`Play ${track.title}`"
          @click="onTrackClick(track.id)"
        >
          <span class="track__art">
            <TrackCover :track="track" class="track__cover" />
            <span class="track__play" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path fill="currentColor" d="M8 5v14l11-7L8 5z" />
              </svg>
            </span>
          </span>

          <span class="track__text">
            <span class="track__title">{{ track.title }}</span>
            <span v-if="subtitle(track)" class="track__sub">{{ subtitle(track) }}</span>
          </span>
        </button>

        <div class="track__actions">
          <span v-if="track.genre" class="track__genre">{{ track.genre }}</span>
          <span class="track__time">{{ formatTime(track.duration) }}</span>

          <span
            v-if="player.currentTrackId === track.id && player.isPlaying"
            class="track__eq"
            aria-label="Playing"
          >
            <span />
            <span />
            <span />
          </span>

          <button
            class="track__fav"
            type="button"
            :aria-label="player.isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'"
            :aria-pressed="player.isFavorite(track.id)"
            @click.stop="player.toggleFavorite(track.id)"
          >
            <svg
              v-if="player.isFavorite(track.id)"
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
        </div>
      </div>
    </li>
  </ul>

  <div v-else class="track-empty">{{ emptyText }}</div>
</template>

<style scoped>
.track-empty {
  padding: 20px 4px;
  color: var(--muted);
}

.track-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.track-list__item {
  scroll-margin-bottom: calc(var(--player-offset) + 16px);
}

.track {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 8px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(255, 255, 255, 0.035);
  transition: background 140ms ease, border-color 140ms ease, transform 140ms ease;
}

.track:hover {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.14);
}

.track--active {
  border-color: rgba(124, 92, 255, 0.6);
  background: linear-gradient(90deg, rgba(124, 92, 255, 0.18), rgba(255, 92, 199, 0.06));
}

.track__main {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  padding: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1 1 auto;
  cursor: pointer;
}

.track__main:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.track__main:focus-visible {
  outline: 2px solid rgba(124, 92, 255, 0.7);
  outline-offset: 4px;
  border-radius: 12px;
}

.track__art {
  position: relative;
  display: block;
  --cover-size: 48px;
  --cover-radius: 14px;
}

.track__play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: var(--cover-radius);
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  opacity: 0;
  transition: opacity 140ms ease;
}

.track__play svg {
  width: 22px;
  height: 22px;
}

.track__main:hover .track__play,
.track__main:focus-visible .track__play {
  opacity: 1;
}

.track__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.track__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 650;
  font-size: 15px;
}

.track--active .track__title {
  color: #fff;
}

.track__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--muted);
}

.track__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
}

.track__genre {
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11px;
  letter-spacing: 0.2px;
  color: rgba(255, 255, 255, 0.78);
  background: rgba(124, 92, 255, 0.14);
  border: 1px solid rgba(124, 92, 255, 0.28);
  white-space: nowrap;
}

.track__time {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
  font-variant-numeric: tabular-nums;
  min-width: 36px;
  text-align: right;
}

.track__fav {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.86);
  border-radius: 999px;
  width: 34px;
  height: 32px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}

.track__fav:hover {
  border-color: rgba(255, 92, 199, 0.55);
  background: rgba(255, 92, 199, 0.12);
  color: #ff9bd9;
}

.track__fav[aria-pressed='true'] {
  color: #ff7ac9;
  border-color: rgba(255, 92, 199, 0.45);
}

.track__favIcon {
  width: 17px;
  height: 17px;
}

.track__eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
  width: 16px;
}

.track__eq span {
  width: 3px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--accent-2), var(--accent));
  animation: eq 900ms ease-in-out infinite;
}

.track__eq span:nth-child(1) {
  height: 60%;
  animation-delay: -200ms;
}

.track__eq span:nth-child(2) {
  height: 100%;
  animation-delay: -500ms;
}

.track__eq span:nth-child(3) {
  height: 45%;
}

@keyframes eq {
  0%,
  100% {
    transform: scaleY(0.4);
  }
  50% {
    transform: scaleY(1);
  }
}

@media (max-width: 640px) {
  .track__genre {
    display: none;
  }

  .track__time {
    min-width: 32px;
  }

  .track__actions {
    gap: 6px;
  }

  .track {
    padding-right: 8px;
  }

  .track__play {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .track__eq span {
    animation: none;
  }
}
</style>
