<script setup>
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import TrackList from '@/components/TrackList.vue'
import { formatTotalTime } from '@/lib/format'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()

onMounted(() => {
  player.loadTracks()
})

const favoritesQueueEnabled = computed(() => player.queueMode === 'favorites')

const totalDuration = computed(() =>
  player.favoriteTracks.reduce((total, track) => total + (track.duration || 0), 0),
)

const subtitle = computed(() => {
  if (player.loading) return 'Loading…'
  const count = player.favoriteTracks.length
  if (count === 0) return 'Your saved tracks will appear here'
  const label = count === 1 ? '1 track' : `${count} tracks`
  return `${label} · ${formatTotalTime(totalDuration.value)}`
})

function toggleQueueMode() {
  player.toggleQueueMode()
}

function clearFavorites() {
  if (player.favoritesCount === 0) return
  if (globalThis.confirm && !globalThis.confirm('Remove all tracks from favorites?')) return
  player.clearFavorites()
}
</script>

<template>
  <section class="fav">
    <header class="fav__header">
      <div>
        <h1 class="fav__title">Favorites</h1>
        <p class="fav__subtitle">{{ subtitle }}</p>
      </div>

      <div class="fav__right">
        <button
          class="fav__toggle"
          :class="{ 'fav__toggle--on': favoritesQueueEnabled }"
          type="button"
          :aria-pressed="favoritesQueueEnabled"
          @click="toggleQueueMode"
        >
          {{ favoritesQueueEnabled ? 'Favorites playlist: ON' : 'Favorites playlist: OFF' }}
        </button>
        <RouterLink class="fav__link" to="/lyrics">Lyrics</RouterLink>
        <RouterLink class="fav__link" to="/">All tracks</RouterLink>
      </div>
    </header>

    <div v-if="player.loading" class="fav__state">Loading…</div>

    <div v-else-if="player.loadError" class="fav__state fav__state--error">
      <span>{{ player.loadError }}</span>
      <button class="fav__retry" type="button" @click="player.loadTracks(true)">Retry</button>
    </div>

    <template v-else>
      <TrackList
        :tracks="player.favoriteTracks"
        empty-text="No favorites yet. Tap the heart on any track."
        queue-mode-on-play="favorites"
      />

      <button
        v-if="player.favoritesCount > 0"
        class="fav__clear"
        type="button"
        @click="clearFavorites"
      >
        Clear favorites
      </button>
    </template>
  </section>
</template>

<style scoped>
.fav {
  padding: 18px 16px 22px;
}

.fav__header {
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

.fav__header::before {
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

.fav__title {
  font-size: 24px;
  margin: 0 0 6px;
  letter-spacing: 0.2px;
}

.fav__subtitle {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.fav__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.fav__toggle {
  appearance: none;
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.fav__toggle:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(255, 255, 255, 0.08);
}

.fav__toggle--on {
  border-color: rgba(124, 92, 255, 0.6);
  background: rgba(124, 92, 255, 0.18);
  color: #fff;
}

.fav__link {
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(124, 92, 255, 0.12);
  border: 1px solid rgba(124, 92, 255, 0.32);
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  text-decoration: none;
  white-space: nowrap;
}

.fav__link:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(124, 92, 255, 0.16);
}

.fav__state {
  padding: 12px 0;
  color: var(--muted);
}

.fav__state--error {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--danger);
}

.fav__retry,
.fav__clear {
  appearance: none;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: var(--text);
  font-size: 12px;
  cursor: pointer;
}

.fav__clear {
  margin-top: 14px;
  color: #ffb3c1;
  border-color: rgba(255, 92, 122, 0.3);
  background: rgba(255, 92, 122, 0.08);
}

.fav__clear:hover {
  background: rgba(255, 92, 122, 0.14);
}

@media (min-width: 920px) {
  .fav {
    padding: 8px 4px 12px;
  }

  .fav__title {
    font-size: 26px;
  }
}
</style>
