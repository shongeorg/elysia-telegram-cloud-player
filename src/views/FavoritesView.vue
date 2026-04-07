<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import TrackList from '@/components/TrackList.vue'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const onlyFavoritesQueue = ref(true)

onMounted(() => {
  player.loadTracks()
})

const favoriteTracks = computed(() => {
  const fav = player.favorites
  if (!fav || fav.size === 0) return []
  return player.tracks.filter((t) => fav.has(String(t.id)))
})

function toggleQueueMode() {
  onlyFavoritesQueue.value = !onlyFavoritesQueue.value
  player.setQueueMode(onlyFavoritesQueue.value ? 'favorites' : 'all')
}
</script>

<template>
  <section class="fav">
    <header class="fav__header">
      <div>
        <h1 class="fav__title">Favorites</h1>
        <p class="fav__subtitle">Your saved tracks.</p>
      </div>

      <div class="fav__right">
        <button class="fav__toggle" type="button" @click="toggleQueueMode">
          {{ onlyFavoritesQueue ? 'Favorites playlist: ON' : 'Favorites playlist: OFF' }}
        </button>
        <RouterLink class="fav__link" to="/lyrics">Lyrics</RouterLink>
        <RouterLink class="fav__link" to="/">All tracks</RouterLink>
      </div>
    </header>

    <div v-if="player.loading" class="fav__state">Loading...</div>
    <div v-else-if="player.error" class="fav__state fav__state--error">{{ player.error }}</div>
    <TrackList
      v-else
      :tracks="favoriteTracks"
      empty-text="No favorites yet. Tap the heart on any track."
      queue-mode-on-play="favorites"
    />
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
    rgba(20, 30, 48, 0.78),
    rgba(20, 30, 48, 0.56) 68%,
    rgba(20, 30, 48, 0)
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}

.fav__title {
  font-size: 22px;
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
  color: var(--danger);
}

@media (min-width: 920px) {
  .fav {
    padding: 8px 4px 12px;
  }
}
</style>
