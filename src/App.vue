<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { RouterView } from 'vue-router'
import BottomPlayer from '@/components/BottomPlayer.vue'
import { readShareValue } from '@/lib/share'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
let appliedShareValue = null

async function applyShareLink() {
  const value = readShareValue(globalThis.location.hash, globalThis.location.search)
  if (!value || value === appliedShareValue) return
  if (player.tracks.length === 0) return

  appliedShareValue = value
  await player.playSharedTrack(value)
}

function onHashChange() {
  void applyShareLink()
}

onMounted(() => {
  void player.loadTracks()
  void applyShareLink()
  globalThis.addEventListener('hashchange', onHashChange)
})

onBeforeUnmount(() => {
  globalThis.removeEventListener('hashchange', onHashChange)
})

watch(
  () => player.tracks.length,
  () => {
    void applyShareLink()
  },
)
</script>

<template>
  <div class="layout">
    <main class="layout__content">
      <RouterView />
    </main>

    <aside class="layout__player">
      <BottomPlayer />
    </aside>
  </div>
</template>

<style>
:root {
  --player-mobile-height: 96px;
  --player-offset: var(--player-mobile-height);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --bg0: #07070b;
  --bg1: #0b0b12;
  --surface: rgba(255, 255, 255, 0.06);
  --surface-2: rgba(255, 255, 255, 0.08);
  --text: rgba(255, 255, 255, 0.92);
  --muted: rgba(255, 255, 255, 0.62);
  --border: rgba(255, 255, 255, 0.12);
  --accent: #7c5cff;
  --accent-2: #ff5cc7;
  --danger: #ff5c7a;
  --shadow: 0 18px 55px rgba(0, 0, 0, 0.55);
  --radius: 18px;
}

html,
body {
  height: 100%;
}

body {
  margin: 0;
  background:
    radial-gradient(circle at 15% 0%, rgba(124, 92, 255, 0.22), transparent 45%),
    radial-gradient(circle at 85% 10%, rgba(255, 92, 199, 0.12), transparent 40%),
    linear-gradient(160deg, #1b2740 0%, #0d1220 55%, #07070b 100%);
  background-attachment: fixed;
  color: var(--text);
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans,
    Helvetica, Arial, 'Apple Color Emoji', 'Segoe UI Emoji';
  -webkit-font-smoothing: antialiased;
}

#app {
  min-height: 100%;
}

.layout {
  min-height: 100%;
}

.layout__content {
  padding-bottom: calc(var(--player-offset) + var(--safe-bottom) + 8px);
}

.layout__player {
  position: relative;
  z-index: 40;
}

@media (min-width: 920px) {
  .layout {
    max-width: 1240px;
    margin: 0 auto;
    padding: 22px 18px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 400px;
    gap: 20px;
    align-items: start;
  }

  .layout__content {
    padding-bottom: 0;
    min-width: 0;
  }

  .layout__player {
    position: sticky;
    top: 22px;
    max-height: calc(100vh - 32px);
    overflow-y: auto;
    scrollbar-width: thin;
  }
}
</style>
