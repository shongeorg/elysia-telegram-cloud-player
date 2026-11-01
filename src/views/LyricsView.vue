<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import TrackCover from '@/components/TrackCover.vue'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const containerEl = ref(null)
const requestedTrackId = ref(null)

function ensureLyrics() {
  const track = player.currentTrack
  if (!track || player.lyrics || player.lyricsLoading) return
  if (requestedTrackId.value === track.id) return
  requestedTrackId.value = track.id
  void player.loadLyrics(track)
}

let syncedRetryTimer = null
let syncedRetryKickoff = null
let syncedRetryAttempts = 0

function retrySyncedLyrics() {
  if (syncedRetryAttempts >= 6) return
  if (!player.currentTrack || !player.lyrics || hasSyncedLyrics.value) return
  syncedRetryAttempts += 1
  void player.refreshSyncedLyrics(player.currentTrack)
}

const hasSyncedLyrics = computed(() => {
  const lines = player.lyrics
  return Array.isArray(lines) && lines.length > 0 && lines[0]?.time !== null
})

const activeLineIndex = computed(() => {
  if (!hasSyncedLyrics.value) return -1
  const time = player.currentTime
  const lines = player.lyrics
  for (let index = lines.length - 1; index >= 0; index--) {
    if (time >= lines[index].time) return index
  }
  return -1
})

const subtitle = computed(() => {
  if (player.lyricsLoading) return 'Searching lyrics…'
  const track = player.currentTrack
  if (!track) return 'Start playing a track'
  return track.artist ? `Now playing: ${track.title} · ${track.artist}` : `Now playing: ${track.title}`
})

function applyActiveLine(index, previous) {
  const container = containerEl.value
  if (!container) return

  const lines = container.querySelectorAll('.lyrics__line')

  if (previous >= 0 && lines[previous]) {
    lines[previous].classList.remove('lyrics__line--active')
    lines[previous].removeAttribute('aria-current')
  }

  if (index >= 0 && lines[index]) {
    lines[index].classList.add('lyrics__line--active')
    lines[index].setAttribute('aria-current', 'true')
  }
}

function scrollBehavior() {
  const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const coarsePointer = globalThis.matchMedia?.('(pointer: coarse)').matches
  return reduceMotion || coarsePointer ? 'auto' : 'smooth'
}

let followSuppressedUntil = 0

function onUserScroll() {
  followSuppressedUntil = Date.now() + 4000
}

function scrollToActiveLine() {
  const container = containerEl.value
  const index = activeLineIndex.value
  if (!container || index < 0) return
  if (Date.now() < followSuppressedUntil) return

  const line = container.querySelectorAll('.lyrics__line')[index]
  if (!line) return

  const containerRect = container.getBoundingClientRect()
  const lineRect = line.getBoundingClientRect()
  const delta = lineRect.top - containerRect.top - container.clientHeight / 2 + lineRect.height / 2

  if (Math.abs(delta) < 6) return
  container.scrollBy({ top: delta, behavior: scrollBehavior() })
}

watch(activeLineIndex, (index, previous) => {
  applyActiveLine(index, previous)
  void nextTick(scrollToActiveLine)
})

watch(
  () => player.lyrics,
  () => {
    void nextTick(() => {
      applyActiveLine(activeLineIndex.value, -1)
      scrollToActiveLine()
      if (player.lyrics && !hasSyncedLyrics.value) {
        if (syncedRetryKickoff) clearTimeout(syncedRetryKickoff)
        syncedRetryKickoff = setTimeout(retrySyncedLyrics, 1500)
      }
    })
  },
)

onMounted(() => {
  ensureLyrics()
  syncedRetryKickoff = setTimeout(retrySyncedLyrics, 2500)
  syncedRetryTimer = setInterval(retrySyncedLyrics, 30000)
  void nextTick(() => {
    applyActiveLine(activeLineIndex.value, -1)
    scrollToActiveLine()
  })
})

onUnmounted(() => {
  if (syncedRetryKickoff) clearTimeout(syncedRetryKickoff)
  if (syncedRetryTimer) clearInterval(syncedRetryTimer)
  syncedRetryKickoff = null
  syncedRetryTimer = null
})

watch(
  () => player.currentTrackId,
  () => {
    requestedTrackId.value = null
    syncedRetryAttempts = 0
    ensureLyrics()
    if (containerEl.value) containerEl.value.scrollTop = 0
  },
)

watch(
  () => player.lyricsLoading,
  (loading) => {
    if (!loading) ensureLyrics()
  },
)
</script>

<template>
  <section class="lyrics">
    <header class="lyrics__header">
      <div class="lyrics__heading">
        <h1 class="lyrics__title">Lyrics</h1>
        <p class="lyrics__subtitle">{{ subtitle }}</p>
      </div>

      <div class="lyrics__right">
        <RouterLink class="lyrics__link" to="/favorites">Favorites</RouterLink>
        <RouterLink class="lyrics__link" to="/">All tracks</RouterLink>
      </div>
    </header>

    <div v-if="player.currentTrack" class="lyrics__track">
      <TrackCover :track="player.currentTrack" class="lyrics__cover" />
      <div class="lyrics__trackMeta">
        <div class="lyrics__trackTitle">{{ player.currentTrack.title }}</div>
        <div class="lyrics__trackSub">
          {{ player.currentTrack.artist || player.currentTrack.fileName }}
        </div>
      </div>
      <span v-if="player.totalInQueue > 0" class="lyrics__queue">
        {{ player.currentPosition }}/{{ player.totalInQueue }}
      </span>
    </div>

    <div v-if="player.lyricsLoading" class="lyrics__state">
      <span class="lyrics__spinner" aria-hidden="true" />
      Searching lyrics…
    </div>

    <div v-else-if="!player.currentTrack" class="lyrics__state">
      Play a track to see lyrics
    </div>

    <div v-else-if="!player.lyrics" class="lyrics__empty">
      <p>{{ player.lyricsError || 'Lyrics not found for this track' }}</p>
      <button class="lyrics__retry" type="button" @click="player.loadLyrics(player.currentTrack, true)">
        Search again
      </button>
    </div>

    <div v-else-if="!hasSyncedLyrics" class="lyrics__container lyrics__container--plain">
      <p class="lyrics__syncNote">Synced highlighting is unavailable right now — showing plain lyrics.</p>
      <p v-for="(line, index) in player.lyrics" :key="index" class="lyrics__plainLine">
        {{ line.text }}
      </p>
    </div>

    <div
      v-else
      ref="containerEl"
      class="lyrics__container"
      @wheel.passive="onUserScroll"
      @touchstart.passive="onUserScroll"
    >
      <button
        v-for="(line, index) in player.lyrics"
        :key="index"
        class="lyrics__line"
        type="button"
        @click="player.seekTo(line.time)"
      >
        {{ line.text }}
      </button>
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
    rgba(20, 30, 48, 0.82),
    rgba(20, 30, 48, 0.58) 68%,
    rgba(20, 30, 48, 0)
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}

.lyrics__heading {
  min-width: 0;
}

.lyrics__title {
  font-size: 24px;
  margin: 0 0 6px;
  letter-spacing: 0.2px;
}

.lyrics__subtitle {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  max-width: 52ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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

.lyrics__track {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  padding: 10px 14px 10px 10px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.04);
}

.lyrics__cover {
  --cover-size: 56px;
  --cover-radius: 14px;
}

.lyrics__trackMeta {
  min-width: 0;
  flex: 1 1 auto;
}

.lyrics__trackTitle {
  font-weight: 700;
  font-size: 15px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lyrics__trackSub {
  margin-top: 3px;
  font-size: 12.5px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lyrics__queue {
  flex: 0 0 auto;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
  color: #cbb8ff;
  border: 1px solid rgba(124, 92, 255, 0.35);
  background: rgba(124, 92, 255, 0.14);
}

.lyrics__state {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 0;
  color: var(--muted);
}

.lyrics__spinner {
  width: 16px;
  height: 16px;
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: var(--accent);
  animation: lyricsSpin 700ms linear infinite;
}

.lyrics__empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 16px 0;
  color: var(--muted);
}

.lyrics__empty p {
  margin: 0;
}

.lyrics__retry {
  appearance: none;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: var(--text);
  font-size: 12px;
  cursor: pointer;
}

.lyrics__container {
  position: relative;
  max-height: calc(100vh - 300px - var(--player-offset));
  overflow-y: auto;
  padding: 18px 20px;
  border-radius: 18px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
  mask-image: linear-gradient(180deg, transparent 0, #000 40px, #000 calc(100% - 40px), transparent 100%);
  -webkit-mask-image: linear-gradient(
    180deg,
    transparent 0,
    #000 40px,
    #000 calc(100% - 40px),
    transparent 100%
  );
}

.lyrics__container--plain {
  mask-image: none;
  -webkit-mask-image: none;
}

.lyrics__container::-webkit-scrollbar {
  width: 8px;
}

.lyrics__container::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
}

.lyrics__container::-webkit-scrollbar-track {
  background: transparent;
}

.lyrics__line {
  display: block;
  width: 100%;
  appearance: none;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.45);
  font: inherit;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.55;
  text-align: left;
  padding: 8px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: color 200ms ease, background 200ms ease, transform 200ms ease;
}

.lyrics__line:hover {
  color: rgba(255, 255, 255, 0.75);
  background: rgba(255, 255, 255, 0.04);
}

.lyrics__line--active {
  color: #fff;
  background: linear-gradient(90deg, rgba(124, 92, 255, 0.22), rgba(255, 92, 199, 0.08));
  transform: translateX(4px);
}

.lyrics__syncNote {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: var(--muted);
  font-size: 12px;
}

.lyrics__plainLine {
  margin: 0 0 6px;
  font-size: 15px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.75);
}

@keyframes lyricsSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 919px) {
  .lyrics {
    padding: 12px 12px 16px;
  }

  .lyrics__header {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 8px;
    padding: 10px 0 8px;
  }

  .lyrics__right {
    width: 100%;
    justify-content: flex-start;
    gap: 6px;
  }

  .lyrics__link {
    padding: 6px 10px;
    font-size: 11px;
  }

  .lyrics__heading {
    width: 100%;
  }

  .lyrics__header::before {
    left: -12px;
    right: -12px;
    background: linear-gradient(
      180deg,
      rgba(16, 22, 38, 0.98),
      rgba(16, 22, 38, 0.92) 72%,
      rgba(16, 22, 38, 0)
    );
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .lyrics__title {
    font-size: 20px;
    margin-bottom: 3px;
  }

  .lyrics__subtitle {
    font-size: 12px;
    max-width: 100%;
  }

  .lyrics__track {
    display: none;
  }

  .lyrics__container {
    max-height: calc(100vh - 210px - var(--player-offset, 0px));
    max-height: calc(100dvh - 210px - var(--player-offset, 0px));
    padding: 12px 14px;
    border-radius: 16px;
    mask-image: none;
    -webkit-mask-image: none;
  }

  .lyrics__line {
    font-size: 16px;
    padding: 8px;
  }

  .lyrics__line--active {
    font-size: 16px;
  }

  .lyrics__plainLine {
    font-size: 14.5px;
  }
}

@media (min-width: 920px) {
  .lyrics {
    padding: 8px 4px 12px;
  }

  .lyrics__title {
    font-size: 26px;
  }

  .lyrics__container {
    max-height: calc(100vh - 320px);
  }}

@media (prefers-reduced-motion: reduce) {
  .lyrics__spinner {
    animation-duration: 2s;
  }
}
</style>
