<script setup>
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import TrackList from '@/components/TrackList.vue'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()

onMounted(() => {
  player.loadTracks()
})

const headerRightLabel = computed(() => {
  const n = player.favoritesCount || 0
  return n > 0 ? `Favorites (${n})` : 'Favorites'
})
</script>

<template>
  <section class="home">
    <header class="home__header">
      <div>
        <h1 class="home__title">Music</h1>
        <p class="home__subtitle">Tap a track to play.</p>
      </div>

      <div class="home__right">
        <RouterLink class="home__link" to="/favorites">{{ headerRightLabel }}</RouterLink>
        <RouterLink class="home__link" to="/lyrics">Lyrics</RouterLink>
        <div class="home__pill">Telegram storage</div>
      </div>
    </header>

    <div v-if="player.loading" class="home__state">Loading...</div>
    <div v-else-if="player.error" class="home__state home__state--error">{{ player.error }}</div>
    <TrackList v-else :tracks="player.tracks" empty-text="No tracks" queue-mode-on-play="all" />
  </section>
</template>

<style scoped>
.home {
  padding: 18px 16px 22px;
}

.home__header {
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

.home__header::before {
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

.home__title {
  font-size: 22px;
  margin: 0 0 6px;
  letter-spacing: 0.2px;
}

.home__subtitle {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.home__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.home__pill {
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  white-space: nowrap;
}

.home__link {
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(124, 92, 255, 0.12);
  border: 1px solid rgba(124, 92, 255, 0.32);
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  text-decoration: none;
  white-space: nowrap;
}

.home__link:hover {
  border-color: rgba(124, 92, 255, 0.55);
  background: rgba(124, 92, 255, 0.16);
}

.home__state {
  padding: 12px 0;
  color: var(--muted);
}

.home__state--error {
  color: var(--danger);
}

@media (min-width: 920px) {
  .home {
    padding: 8px 4px 12px;
  }
}
</style>
