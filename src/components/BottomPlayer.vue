<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const rootEl = ref(null)

const title = computed(() => player.currentTrack?.title || 'Оберіть пісню')

const canPlay = computed(() => Boolean(player.currentTrack?.url))
const playLabel = computed(() => (player.isPlaying ? 'Pause' : 'Play'))

const queuePositionLabel = computed(() => {
  const pos = player.currentPosition
  const total = player.totalInQueue
  if (!pos || !total) return ''
  return `${pos}/${total}`
})

const seekMax = computed(() => (player.duration > 0 ? player.duration : 0))
const seekValue = computed(() => Math.min(player.currentTime, seekMax.value || 0))

function onSeekInput(e) {
  const value = Number(e.target.value)
  player.seekTo(value)
}

function onVolumeInput(e) {
  const value = Number(e.target.value)
  player.setVolume(value)
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00'
  const s = Math.floor(seconds)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

let ro = null
let mql = null

function updatePlayerOffset() {
  const el = rootEl.value
  if (!el) return

  const isMobile = globalThis.matchMedia?.('(max-width: 919px)')?.matches ?? true
  const measured = Math.ceil(el.getBoundingClientRect().height)
  const offset = isMobile ? measured : 0
  document.documentElement.style.setProperty('--player-offset', `${offset}px`)
}

onMounted(() => {
  updatePlayerOffset()
  requestAnimationFrame(() => updatePlayerOffset())

  if (globalThis.ResizeObserver && rootEl.value) {
    ro = new ResizeObserver(() => updatePlayerOffset())
    ro.observe(rootEl.value)
  }

  if (globalThis.matchMedia) {
    mql = globalThis.matchMedia('(max-width: 919px)')
    const onChange = () => updatePlayerOffset()
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else mql.addListener(onChange)
    mql._codexOnChange = onChange
  }
})

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null

  if (mql) {
    const onChange = mql._codexOnChange
    if (onChange) {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else mql.removeListener(onChange)
    }
  }
  mql = null
})
</script>

<template>
  <div ref="rootEl" class="player" role="region" aria-label="Music player">
    <div class="player__card">
      <header class="player__header">
        <div class="player__cover" aria-hidden="true">
          <div class="player__coverPh" />
        </div>

        <div class="player__meta">
          <div class="player__title" :title="title">{{ title }}</div>
          <div class="player__subtitle player__subtitle--muted">{{ canPlay ? 'Ready' : 'Select a track' }}</div>
          <div v-if="queuePositionLabel" class="player__queuePos">{{ queuePositionLabel }}</div>
        </div>

        <button
          class="player__fav"
          type="button"
          :disabled="!player.currentTrackId"
          :aria-label="
            player.currentTrackId && player.isFavorite(player.currentTrackId)
              ? 'Remove from favorites'
              : 'Add to favorites'
          "
          @click="
            player.currentTrackId ? player.toggleFavorite(player.currentTrackId) : null
          "
        >
          <svg
            v-if="player.currentTrackId && player.isFavorite(player.currentTrackId)"
            viewBox="0 0 24 24"
            aria-hidden="true"
            class="player__favIcon"
          >
            <path
              fill="currentColor"
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="player__favIcon">
            <path
              fill="currentColor"
              d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5 18.5 5 20 6.5 20 8.5c0 2.89-3.14 5.74-7.9 10.05z"
            />
          </svg>
        </button>
      </header>

      <div class="player__controls">
        <button
          class="player__iconBtn"
          type="button"
          :disabled="!canPlay"
          aria-label="Previous"
          @click="player.playPrev()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="currentColor"
              d="M6 5h2v14H6V5zm3.5 7L20 19V5L9.5 12z"
            />
          </svg>
        </button>

        <button
          class="player__playBtn"
          type="button"
          :disabled="!canPlay"
          :aria-label="playLabel"
          @click="player.togglePlay()"
        >
          <svg v-if="!player.isPlaying" viewBox="0 0 24 24" aria-hidden="true" class="player__icon player__icon--big">
            <path fill="currentColor" d="M8 5v14l11-7L8 5z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="player__icon player__icon--big">
            <path fill="currentColor" d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
          </svg>
        </button>

        <button
          class="player__iconBtn"
          type="button"
          :disabled="!canPlay"
          aria-label="Next"
          @click="player.playNext()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="currentColor"
              d="M16 5h2v14h-2V5zM4 19V5l10.5 7L4 19z"
            />
          </svg>
        </button>
      </div>

      <div class="player__seek">
        <span class="player__time">{{ formatTime(player.currentTime) }}</span>
        <input
          class="player__range"
          type="range"
          min="0"
          :max="seekMax"
          step="0.1"
          :value="seekValue"
          :disabled="!canPlay || seekMax <= 0"
          aria-label="Seek"
          @input="onSeekInput"
        />
        <span class="player__time">{{ formatTime(player.duration) }}</span>
      </div>

      <div class="player__bottom">
        <button
          class="player__iconBtn player__iconBtn--mute"
          type="button"
          :disabled="!canPlay"
          aria-label="Mute"
          @click="player.toggleMuted()"
        >
          <svg v-if="!player.muted" viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="currentColor"
              d="M3 10v4h4l5 4V6L7 10H3zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.05A4.49 4.49 0 0 0 16.5 12zm-2.5-9.23v2.06c2.89.86 5 3.54 5 6.7s-2.11 5.84-5 6.7v2.06c4.01-.91 7-4.49 7-8.76s-2.99-7.85-7-8.76z"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="currentColor"
              d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v3.38l2.45 2.45c.03-.26.05-.53.05-.8zM19 12c0 .94-.2 1.82-.56 2.62l1.51 1.51A8.93 8.93 0 0 0 21 12c0-4.27-2.99-7.85-7-8.76v2.06c2.89.86 5 3.54 5 6.7zM4.27 3L3 4.27 7.73 9H3v6h4l5 4v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 6l-1.82 1.46L12 9.27V6z"
            />
          </svg>
        </button>

        <input
          class="player__range player__range--vol"
          type="range"
          min="0"
          max="1"
          step="0.01"
          :value="player.volume"
          :disabled="!canPlay"
          aria-label="Volume"
          @input="onVolumeInput"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.player {
  /* mobile: fixed bottom bar */
  position: fixed;
  inset: auto 0 0 0;
  padding: 10px 12px 12px;
  z-index: 50;
}

.player__card {
  max-width: 1180px;
  margin: 0 auto;
  border-radius: var(--radius);
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(18, 18, 24, 0.78);
  backdrop-filter: blur(14px);
  box-shadow: var(--shadow);
  padding: 14px 14px 12px;
}

.player__header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.player__cover {
  width: 54px;
  height: 54px;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  flex: 0 0 auto;
}

.player__coverImg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.player__coverPh {
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at 30% 30%, rgba(124, 92, 255, 0.35), rgba(255, 255, 255, 0.04));
}

.player__meta {
  min-width: 0;
}

.player__fav {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.88);
  border-radius: 16px;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex: 0 0 auto;
}

.player__fav:hover:not(:disabled) {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.08);
}

.player__fav:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.player__favIcon {
  width: 20px;
  height: 20px;
}

.player__title {
  color: #fff;
  font-weight: 750;
  font-size: 14px;
  letter-spacing: 0.2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player__subtitle {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.68);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player__subtitle--muted {
  color: rgba(255, 255, 255, 0.5);
}

.player__queuePos {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--accent);
  letter-spacing: 0.5px;
}

.player__controls {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.player__iconBtn {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.player__iconBtn:hover:not(:disabled) {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.08);
}

.player__iconBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.player__playBtn {
  appearance: none;
  border: 1px solid rgba(124, 92, 255, 0.55);
  background: radial-gradient(circle at 30% 30%, rgba(124, 92, 255, 0.42), rgba(255, 255, 255, 0.06));
  color: #fff;
  border-radius: 18px;
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 18px 45px rgba(124, 92, 255, 0.22);
}

.player__playBtn:hover:not(:disabled) {
  filter: brightness(1.06);
}

.player__playBtn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.player__icon {
  width: 20px;
  height: 20px;
}

.player__icon--big {
  width: 24px;
  height: 24px;
}

.player__seek {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.player__time {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.62);
  width: 42px;
  text-align: center;
  flex: 0 0 auto;
}

.player__bottom {
  display: none;
}

.player__iconBtn--mute {
  width: 42px;
  height: 40px;
}

.player__range {
  width: 100%;
  accent-color: var(--accent);
}

.player__range--vol {
  width: 100%;
}

@media (min-width: 920px) {
  .player {
    position: static;
    padding: 0;
  }

  .player__card {
    padding: 18px 18px 16px;
  }

  .player__cover {
    width: 72px;
    height: 72px;
    border-radius: 24px;
  }

  .player__title {
    font-size: 16px;
  }

  .player__controls {
    margin-top: 16px;
    gap: 14px;
  }

  .player__bottom {
    margin-top: 10px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .player__iconBtn {
    width: 46px;
    height: 46px;
  }

  .player__playBtn {
    width: 64px;
    height: 64px;
    border-radius: 22px;
  }

  .player__range--vol {
    width: 200px;
  }
}
</style>
