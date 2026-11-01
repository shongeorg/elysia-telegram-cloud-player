<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import TrackList from '@/components/TrackList.vue'
import { formatTotalTime } from '@/lib/format'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const query = ref('')
const selectedGenre = ref('all')

onMounted(() => {
  player.loadTracks()
})

const genres = computed(() => {
  const unique = new Set()
  for (const track of player.tracks) {
    if (track.genre) unique.add(track.genre)
  }
  return Array.from(unique).sort((left, right) => left.localeCompare(right))
})

const hasUnknownGenre = computed(() => player.tracks.some((track) => !track.genre))

const totalDuration = computed(() =>
  player.tracks.reduce((total, track) => total + (track.duration || 0), 0),
)

const subtitle = computed(() => {
  if (player.loading) return 'Loading your Telegram library…'
  const count = player.tracks.length
  if (count === 0) return 'No tracks yet'
  const label = count === 1 ? '1 track' : `${count} tracks`
  return `${label} · ${formatTotalTime(totalDuration.value)}`
})

const filteredTracks = computed(() => {
  const search = query.value.trim().toLowerCase()
  return player.tracks.filter((track) => {
    if (selectedGenre.value === 'unknown') {
      if (track.genre) return false
    } else if (selectedGenre.value !== 'all' && track.genre !== selectedGenre.value) {
      return false
    }

    if (!search) return true

    return [track.title, track.artist, track.album, track.fileName].some(
      (value) => value && String(value).toLowerCase().includes(search),
    )
  })
})

const headerRightLabel = computed(() => {
  const count = player.favoritesCount || 0
  return count > 0 ? `Favorites (${count})` : 'Favorites'
})

const emptyText = computed(() =>
  player.tracks.length === 0 ? 'No tracks' : 'Nothing matches your search',
)

function resetFilters() {
  query.value = ''
  selectedGenre.value = 'all'
}
</script>

<template>
  <section class="home">
    <header class="home__header">
      <div>
        <h1 class="home__title">Music</h1>
        <p class="home__subtitle">{{ subtitle }}</p>
      </div>

      <div class="home__right">
        <RouterLink class="home__link" to="/lyrics">Lyrics</RouterLink>
        <RouterLink class="home__link" to="/favorites">{{ headerRightLabel }}</RouterLink>
        <div class="home__pill">Telegram storage</div>
      </div>
    </header>

    <div class="home__tools">
      <input
        id="track-search"
        v-model="query"
        class="home__search"
        type="search"
        name="search"
        placeholder="Search title, artist, album"
        aria-label="Search tracks"
      />

      <div class="home__genres" role="group" aria-label="Filter by genre">
        <button
          class="home__chip"
          :class="{ 'home__chip--active': selectedGenre === 'all' }"
          type="button"
          @click="selectedGenre = 'all'"
        >
          All
        </button>
        <button
          v-for="genre in genres"
          :key="genre"
          class="home__chip"
          :class="{ 'home__chip--active': selectedGenre === genre }"
          type="button"
          @click="selectedGenre = genre"
        >
          {{ genre }}
        </button>
        <button
          v-if="hasUnknownGenre"
          class="home__chip"
          :class="{ 'home__chip--active': selectedGenre === 'unknown' }"
          type="button"
          @click="selectedGenre = 'unknown'"
        >
          Unknown
        </button>
      </div>
    </div>

    <div v-if="player.loading" class="home__state">Loading…</div>

    <div v-else-if="player.loadError" class="home__state home__state--error">
      <span>{{ player.loadError }}</span>
      <button class="home__retry" type="button" @click="player.loadTracks(true)">Retry</button>
    </div>

    <template v-else>
      <TrackList
        :tracks="filteredTracks"
        :empty-text="emptyText"
        queue-mode-on-play="all"
      />
      <button
        v-if="filteredTracks.length === 0 && player.tracks.length > 0"
        class="home__reset"
        type="button"
        @click="resetFilters"
      >
        Reset filters
      </button>
    </template>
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
    rgba(20, 30, 48, 0.82),
    rgba(20, 30, 48, 0.58) 68%,
    rgba(20, 30, 48, 0)
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}

.home__title {
  font-size: 24px;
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

.home__tools {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.home__search {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 14px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text);
  font: inherit;
  font-size: 14px;
  outline: none;
}

.home__search::placeholder {
  color: rgba(255, 255, 255, 0.42);
}

.home__search:focus {
  border-color: rgba(124, 92, 255, 0.6);
  background: rgba(255, 255, 255, 0.07);
}

.home__genres {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.home__genres::-webkit-scrollbar {
  display: none;
}

.home__chip {
  appearance: none;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}

.home__chip:hover {
  border-color: rgba(124, 92, 255, 0.5);
}

.home__chip--active {
  color: #fff;
  border-color: rgba(124, 92, 255, 0.65);
  background: linear-gradient(135deg, rgba(124, 92, 255, 0.32), rgba(255, 92, 199, 0.2));
}

.home__state {
  padding: 12px 0;
  color: var(--muted);
}

.home__state--error {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--danger);
}

.home__retry,
.home__reset {
  appearance: none;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: var(--text);
  font-size: 12px;
  cursor: pointer;
}

.home__reset {
  margin-top: 12px;
}

@media (max-width: 640px) {
  .home__pill {
    display: none;
  }

  .home__search {
    font-size: 16px;
  }
}

@media (min-width: 920px) {
  .home {
    padding: 8px 4px 12px;
  }

  .home__title {
    font-size: 26px;
  }
}
</style>
