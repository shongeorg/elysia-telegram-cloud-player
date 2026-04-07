<script setup>
import { RouterView } from 'vue-router'
import BottomPlayer from '@/components/BottomPlayer.vue'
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
  --player-mobile-height: 184px;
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
  background: #141e30;
  background: -webkit-linear-gradient(to right, #243b55, #141e30);
  background: linear-gradient(to right, #243b55, #141e30);
  color: var(--text);
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans,
    Helvetica, Arial, 'Apple Color Emoji', 'Segoe UI Emoji';
}

#app {
  min-height: 100%;
}

.layout {
  min-height: 100%;
}

.layout__content {
  padding-bottom: calc(var(--player-offset) + var(--safe-bottom));
}

.layout__player {
  /* mobile: BottomPlayer is fixed itself; keep aside for semantics */
}

@media (min-width: 920px) {
  .layout {
    max-width: 1180px;
    margin: 0 auto;
    padding: 22px 18px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 380px;
    gap: 18px;
    align-items: start;
  }

  .layout__content {
    padding-bottom: 0;
  }

  .layout__player {
    position: sticky;
    top: 18px;
  }
}

</style>
