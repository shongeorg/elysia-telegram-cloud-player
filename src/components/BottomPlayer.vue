<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import PlayerSeek from '@/components/PlayerSeek.vue'
import TrackCover from '@/components/TrackCover.vue'
import { formatTime } from '@/lib/format'
import { buildShareUrl } from '@/lib/share'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const rootEl = ref(null)
const expanded = ref(false)
const isMobileViewport = ref(true)

const title = computed(() => player.currentTrack?.title || 'Select a track')

const subtitle = computed(() => {
  const track = player.currentTrack
  if (!track) return 'Pick a song from the list'
  const parts = [track.artist, track.album, track.genre, track.year].filter(Boolean)
  if (parts.length > 0) return parts.join(' · ')
  return track.fileName || 'Ready to play'
})

const canPlay = computed(() => Boolean(player.currentTrack?.url))
const playLabel = computed(() => (player.isPlaying ? 'Pause' : 'Play'))
const seekMax = computed(() => (player.duration > 0 ? player.duration : 0))
const seekPreview = ref(null)
const shareToast = ref('')
let shareTimer = null

const displayTime = computed(() =>
  seekPreview.value === null ? player.currentTime : seekPreview.value,
)

const repeatTitle = computed(() => {
  if (player.repeat === 'one') return 'Repeat one'
  if (player.repeat === 'all') return 'Repeat all'
  return 'Repeat off'
})

function onSeekPreview(value) {
  seekPreview.value = value
}

function onSeek(value) {
  seekPreview.value = null
  player.seekTo(value)
}

function showShareToast(message) {
  shareToast.value = message
  if (shareTimer) clearTimeout(shareTimer)
  shareTimer = setTimeout(() => {
    shareToast.value = ''
    shareTimer = null
  }, 2400)
}

async function shareCurrentTrack() {
  const track = player.currentTrack
  if (!track) return

  const url = buildShareUrl(track, player.tracks)
  const text = track.artist ? `${track.title} — ${track.artist}` : track.title

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: track.title, text, url })
      return
    } catch (error) {
      if (error?.name === 'AbortError') return
    }
  }

  try {
    await navigator.clipboard.writeText(url)
    showShareToast('Link copied')
  } catch {
    showShareToast('Could not copy link')
  }
}

watch(
  () => player.currentTrackId,
  () => {
    seekPreview.value = null
  },
)

function onVolumeChange(value) {
  player.setVolume(value)
}

function toggleExpanded() {
  if (!isMobileViewport.value) return
  expanded.value = !expanded.value
}

function onKeydown(event) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
  const target = event.target
  const tag = target?.tagName ? target.tagName.toLowerCase() : ''
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return

  if (event.code === 'Space') {
    event.preventDefault()
    player.togglePlay()
  } else if (event.code === 'ArrowRight') {
    event.preventDefault()
    player.seekBy(5)
  } else if (event.code === 'ArrowLeft') {
    event.preventDefault()
    player.seekBy(-5)
  } else if (event.code === 'KeyN') {
    player.playNext()
  } else if (event.code === 'KeyP') {
    player.playPrev()
  } else if (event.code === 'KeyM') {
    player.toggleMuted()
  } else if (event.code === 'KeyF' && player.currentTrackId) {
    player.toggleFavorite(player.currentTrackId)
  } else if (event.code === 'Escape' && expanded.value) {
    expanded.value = false
  }
}

let ro = null
let mql = null

function updatePlayerOffset() {
  const element = rootEl.value
  if (!element) return

  const isMobile = globalThis.matchMedia?.('(max-width: 919px)')?.matches ?? true
  isMobileViewport.value = isMobile
  const measured = Math.ceil(element.getBoundingClientRect().height)
  const offset = isMobile && !expanded.value ? measured : 0
  document.documentElement.style.setProperty('--player-offset', `${offset}px`)
}

watch(expanded, (value) => {
  document.body.style.overflow = value ? 'hidden' : ''
  requestAnimationFrame(() => updatePlayerOffset())
})

onMounted(() => {
  updatePlayerOffset()
  requestAnimationFrame(() => updatePlayerOffset())
  window.addEventListener('keydown', onKeydown)

  if (globalThis.ResizeObserver && rootEl.value) {
    ro = new ResizeObserver(() => updatePlayerOffset())
    ro.observe(rootEl.value)
  }

  if (globalThis.matchMedia) {
    mql = globalThis.matchMedia('(max-width: 919px)')
    const onChange = () => {
      if (!mql.matches) expanded.value = false
      updatePlayerOffset()
    }
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else mql.addListener(onChange)
    mql._onChange = onChange
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
  if (shareTimer) clearTimeout(shareTimer)

  if (ro) ro.disconnect()
  ro = null

  if (mql) {
    const onChange = mql._onChange
    if (onChange) {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else mql.removeListener(onChange)
    }
  }
  mql = null
})
</script>

<template>
  <div
    ref="rootEl"
    class="player"
    :class="{ 'player--expanded': expanded }"
    role="region"
    aria-label="Music player"
  >
    <div class="player__card">
      <div v-if="shareToast" class="player__toast" role="status">{{ shareToast }}</div>

      <button
        v-if="expanded"
        class="player__collapse"
        type="button"
        aria-label="Collapse player"
        @click="expanded = false"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z" />
        </svg>
      </button>

      <header class="player__header">
        <button
          class="player__coverBtn"
          type="button"
          :aria-label="expanded ? 'Collapse player' : 'Expand player'"
          @click="toggleExpanded"
        >
          <TrackCover :track="player.currentTrack" class="player__cover" />
        </button>

        <div class="player__meta">
          <div class="player__title" :title="title">{{ title }}</div>
          <div class="player__subtitle">{{ subtitle }}</div>
          <div class="player__extra">
            <span v-if="player.currentTrackId && player.totalInQueue > 0" class="player__queue">
              {{ player.currentPosition }}/{{ player.totalInQueue }}
            </span>
            <RouterLink class="player__lyricsLink" to="/lyrics">Lyrics</RouterLink>
            <button
              class="player__lyricsLink player__shareBtn"
              type="button"
              aria-label="Share track"
              @click="shareCurrentTrack"
            >
              Share
            </button>
          </div>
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
          :aria-pressed="Boolean(player.currentTrackId && player.isFavorite(player.currentTrackId))"
          @click="player.currentTrackId ? player.toggleFavorite(player.currentTrackId) : null"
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

        <div class="player__miniControls">
          <button
            class="player__miniBtn"
            type="button"
            :disabled="!canPlay"
            aria-label="Previous"
            @click="player.playPrev()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M6 5h2v14H6V5zm3.5 7L20 19V5L9.5 12z" />
            </svg>
          </button>
          <button
            class="player__miniBtn player__miniBtn--play"
            type="button"
            :disabled="!canPlay"
            :aria-label="playLabel"
            @click="player.togglePlay()"
          >
            <svg v-if="!player.isPlaying" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M8 5v14l11-7L8 5z" />
            </svg>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
            </svg>
          </button>
          <button
            class="player__miniBtn"
            type="button"
            :disabled="!canPlay"
            aria-label="Next"
            @click="player.playNext()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M16 5h2v14h-2V5zM4 19V5l10.5 7L4 19z" />
            </svg>
          </button>
        </div>
      </header>

      <div v-if="player.playbackError" class="player__error">{{ player.playbackError }}</div>

      <div v-show="expanded || player.currentTrackId" class="player__seek">
        <span class="player__time">{{ formatTime(displayTime) }}</span>
        <PlayerSeek
          :value="player.currentTime"
          :max="seekMax"
          :buffered="player.buffered"
          :disabled="!canPlay || seekMax <= 0"
          label="Seek"
          @preview="onSeekPreview"
          @seek="onSeek"
        />
        <span class="player__time">{{ formatTime(player.duration) }}</span>
        <button
          class="player__miniBtn player__seekRepeat"
          :class="{ 'player__miniBtn--on': player.repeat !== 'off' }"
          type="button"
          :aria-pressed="player.repeat !== 'off'"
          :aria-label="repeatTitle"
          :title="repeatTitle"
          @click="player.cycleRepeat()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"
            />
          </svg>
          <span v-if="player.repeat === 'one'" class="player__repeatBadge">1</span>
        </button>
      </div>

      <div class="player__controls">
        <button
          class="player__iconBtn"
          :class="{ 'player__iconBtn--on': player.shuffle }"
          type="button"
          :aria-pressed="player.shuffle"
          aria-label="Shuffle"
          title="Shuffle"
          @click="player.toggleShuffle()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
            />
          </svg>
        </button>

        <button
          class="player__iconBtn"
          type="button"
          :disabled="!canPlay"
          aria-label="Previous"
          @click="player.playPrev()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path fill="currentColor" d="M6 5h2v14H6V5zm3.5 7L20 19V5L9.5 12z" />
          </svg>
        </button>

        <button
          class="player__playBtn"
          type="button"
          :disabled="!canPlay"
          :aria-label="playLabel"
          @click="player.togglePlay()"
        >
          <span v-if="player.isBuffering" class="player__spinner" aria-hidden="true" />
          <svg
            v-else-if="!player.isPlaying"
            viewBox="0 0 24 24"
            aria-hidden="true"
            class="player__icon player__icon--big"
          >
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
            <path fill="currentColor" d="M16 5h2v14h-2V5zM4 19V5l10.5 7L4 19z" />
          </svg>
        </button>

        <button
          class="player__iconBtn"
          :class="{ 'player__iconBtn--on': player.repeat !== 'off' }"
          type="button"
          :aria-pressed="player.repeat !== 'off'"
          :aria-label="repeatTitle"
          :title="repeatTitle"
          @click="player.cycleRepeat()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" class="player__icon">
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"
            />
          </svg>
          <span v-if="player.repeat === 'one'" class="player__repeatBadge">1</span>
        </button>
      </div>

      <div class="player__bottom">
        <button
          class="player__iconBtn player__iconBtn--mute"
          type="button"
          :aria-label="player.muted ? 'Unmute' : 'Mute'"
          :aria-pressed="player.muted"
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

        <PlayerSeek
          :value="player.muted ? 0 : player.volume"
          :max="1"
          :disabled="false"
          label="Volume"
          @seek="onVolumeChange"
        />

        <span class="player__volumeValue">{{ Math.round((player.muted ? 0 : player.volume) * 100) }}%</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.player {
  position: fixed;
  inset: auto 0 0 0;
  padding: 8px 10px calc(8px + var(--safe-bottom));
  z-index: 50;
}

.player__card {
  position: relative;
  max-width: 1180px;
  margin: 0 auto;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(13, 13, 19, 0.92);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 18px 55px rgba(0, 0, 0, 0.55);
  padding: 10px 12px;
}

.player__miniProgress {
  position: absolute;
  top: 0;
  left: 16px;
  right: 16px;
  height: 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.player__miniProgress span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--accent), var(--accent-2));
  transition: width 200ms linear;
}

.player__collapse {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.85);
  cursor: pointer;
}

.player__collapse svg {
  width: 22px;
  height: 22px;
}

.player__header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.player__coverBtn {
  appearance: none;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  display: block;
  cursor: pointer;
  flex: 0 0 auto;
}

.player__cover {
  --cover-size: 48px;
  --cover-radius: 14px;
}

.player__meta {
  flex: 1 1 auto;
  min-width: 0;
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
  margin-top: 3px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.62);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player__extra {
  display: none;
  align-items: center;
  gap: 8px;
  margin-top: 7px;
}

.player__queue {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.4px;
  color: #cbb8ff;
  border: 1px solid rgba(124, 92, 255, 0.35);
  background: rgba(124, 92, 255, 0.14);
}

.player__lyricsLink {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  text-decoration: none;
  color: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
}

.player__lyricsLink:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(124, 92, 255, 0.14);
}

.player__shareBtn {
  appearance: none;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.player__toast {
  position: absolute;
  top: 10px;
  left: 50%;
  z-index: 6;
  transform: translateX(-50%);
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(20, 20, 30, 0.95);
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

.player__fav {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.88);
  border-radius: 999px;
  width: 38px;
  height: 38px;
  display: none;
  place-items: center;
  cursor: pointer;
  flex: 0 0 auto;
}

.player__fav[aria-pressed='true'] {
  color: #ff7ac9;
  border-color: rgba(255, 92, 199, 0.45);
  background: rgba(255, 92, 199, 0.12);
}

.player__fav:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.player__favIcon {
  width: 18px;
  height: 18px;
}

.player__miniControls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.player__miniBtn {
  position: relative;
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
  border-radius: 999px;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.player__miniBtn--play {
  border-color: rgba(124, 92, 255, 0.55);
  background: linear-gradient(160deg, rgba(124, 92, 255, 0.95), rgba(255, 92, 199, 0.85));
  box-shadow: 0 8px 20px rgba(124, 92, 255, 0.3);
}

.player__miniBtn--on {
  color: #cbb8ff;
  border-color: rgba(124, 92, 255, 0.6);
  background: rgba(124, 92, 255, 0.18);
}

.player__seekRepeat {
  display: none;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
}

.player__miniBtn svg {
  width: 20px;
  height: 20px;
}

.player__miniBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.player__error {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(255, 92, 122, 0.12);
  border: 1px solid rgba(255, 92, 122, 0.28);
  color: #ffb3c1;
  font-size: 12px;
}

.player__seek {
  display: none;
  margin-top: 10px;
  align-items: center;
  gap: 10px;
}

.player__time {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.58);
  width: 38px;
  text-align: center;
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

.player__controls {
  display: none;
  margin-top: 6px;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.player__iconBtn {
  position: relative;
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}

.player__iconBtn:hover:not(:disabled) {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.09);
}

.player__iconBtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.player__iconBtn--on {
  color: #cbb8ff;
  border-color: rgba(124, 92, 255, 0.6);
  background: rgba(124, 92, 255, 0.18);
}

.player__iconBtn--mute {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
}

.player__playBtn {
  position: relative;
  appearance: none;
  border: 1px solid rgba(124, 92, 255, 0.55);
  background: linear-gradient(160deg, rgba(124, 92, 255, 0.95), rgba(255, 92, 199, 0.85));
  color: #fff;
  border-radius: 999px;
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 14px 34px rgba(124, 92, 255, 0.35);
  transition: transform 120ms ease, filter 120ms ease;
}

.player__playBtn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.07);
}

.player__playBtn:disabled {
  opacity: 0.5;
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

.player__spinner {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  animation: spin 700ms linear infinite;
}

.player__repeatBadge {
  position: absolute;
  right: 6px;
  bottom: 5px;
  font-size: 9px;
  font-weight: 800;
  color: #fff;
}

.player__bottom {
  display: none;
  margin-top: 8px;
  align-items: center;
  gap: 10px;
}

.player__volumeValue {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.55);
  width: 34px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  flex: 0 0 auto;
}

.player--expanded {
  inset: 0;
  padding: 0;
  z-index: 100;
}

.player--expanded .player__card {
  position: absolute;
  inset: 0;
  max-width: none;
  border-radius: 0;
  border: 0;
  display: flex;
  flex-direction: column;
  padding: 18px 18px calc(20px + var(--safe-bottom));
  background:
    radial-gradient(circle at 50% 0%, rgba(124, 92, 255, 0.28), transparent 55%),
    linear-gradient(180deg, #161a28 0%, #0a0a10 60%);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.player--expanded .player__miniProgress {
  display: none;
}

.player--expanded .player__header {
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  gap: 18px;
  padding: 8px 0;
}

.player--expanded .player__cover {
  --cover-size: min(74vw, 340px, 46vh);
  --cover-radius: 26px;
}

.player--expanded .player__coverBtn {
  cursor: default;
}

.player--expanded .player__meta {
  flex: 0 0 auto;
  max-width: 100%;
}

.player--expanded .player__title {
  font-size: 22px;
  white-space: normal;
  line-height: 1.2;
}

.player--expanded .player__subtitle {
  font-size: 13.5px;
  white-space: normal;
}

.player--expanded .player__fav {
  display: grid;
  position: absolute;
  top: 16px;
  left: 16px;
}

.player--expanded .player__extra {
  display: flex;
  justify-content: center;
}

.player--expanded .player__miniControls {
  display: none;
}

.player--expanded .player__seek,
.player--expanded .player__controls,
.player--expanded .player__bottom {
  display: flex;
}

.player--expanded .player__seekRepeat {
  display: none;
}

.player--expanded .player__seek {
  margin-top: 0;
}

.player--expanded .player__controls {
  margin-top: 12px;
  gap: 14px;
}

.player--expanded .player__bottom {
  margin-top: 10px;
}

.player--expanded .player__iconBtn {
  width: 46px;
  height: 46px;
  border-radius: 16px;
}

.player--expanded .player__playBtn {
  width: 68px;
  height: 68px;
}

@media (max-width: 919px) {
  .player__card {
    padding: 8px 10px 10px;
    background: rgba(13, 13, 19, 0.98);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .player__header {
    gap: 10px;
  }

  .player__miniControls {
    gap: 4px;
  }

  .player__miniBtn {
    width: 42px;
    height: 42px;
  }

  .player__miniBtn svg {
    width: 21px;
    height: 21px;
  }

  .player__seek {
    display: flex;
    margin-top: 2px;
    gap: 8px;
  }

  .player__time {
    width: 34px;
    font-size: 10.5px;
  }

  .player__seekRepeat {
    display: grid;
  }
}

@media (min-width: 920px) {
  .player {
    position: static;
    padding: 0;
  }

  .player__card {
    padding: 16px;
  }

  .player__miniProgress {
    display: none;
  }

  .player__header {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .player__coverBtn {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .player__cover {
    --cover-size: min(100%, 260px);
    --cover-radius: 22px;
  }

  .player__meta {
    flex: 0 0 auto;
  }

  .player__title {
    font-size: 17px;
  }

  .player__subtitle {
    font-size: 12.5px;
  }

  .player__extra {
    display: flex;
  }

  .player__fav {
    display: grid;
    position: absolute;
    top: 28px;
    right: 28px;
    background: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }

  .player__miniControls {
    display: none;
  }

  .player__seek {
    display: flex;
    margin-top: 12px;
  }

  .player__controls {
    display: flex;
    margin-top: 10px;
    gap: 12px;
  }

  .player__bottom {
    display: flex;
  }

  .player__iconBtn {
    width: 44px;
    height: 44px;
  }

  .player__playBtn {
    width: 62px;
    height: 62px;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player__spinner {
    animation-duration: 2s;
  }
}
</style>
