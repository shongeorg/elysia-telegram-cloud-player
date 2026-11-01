<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  value: { type: Number, default: 0 },
  max: { type: Number, default: 0 },
  buffered: { type: Number, default: 0 },
  disabled: { type: Boolean, default: false },
  label: { type: String, default: 'Seek' },
})

const emit = defineEmits(['seek', 'preview'])

const barEl = ref(null)
const dragging = ref(false)
const draft = ref(0)

const shown = computed(() => (dragging.value ? draft.value : props.value))

const playedPercent = computed(() => {
  if (props.max <= 0) return 0
  return Math.min(100, Math.max(0, (shown.value / props.max) * 100))
})

const bufferedPercent = computed(() => {
  if (props.max <= 0) return 0
  return Math.min(100, Math.max(0, (props.buffered / props.max) * 100))
})

function ratioFromEvent(event) {
  const element = barEl.value
  if (!element) return 0
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0) return 0
  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
}

function onPointerDown(event) {
  if (props.disabled || props.max <= 0) return
  event.preventDefault()
  dragging.value = true
  draft.value = ratioFromEvent(event) * props.max
  emit('preview', draft.value)
  barEl.value?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event) {
  if (!dragging.value) return
  event.preventDefault()
  draft.value = ratioFromEvent(event) * props.max
  emit('preview', draft.value)
}

function onPointerUp(event) {
  if (!dragging.value) return
  const next = ratioFromEvent(event) * props.max
  dragging.value = false
  emit('seek', next)
}

function onPointerCancel() {
  if (!dragging.value) return
  dragging.value = false
  emit('preview', null)
}

function onKeydown(event) {
  if (props.disabled || props.max <= 0) return
  const step = Math.max(props.max / 100, props.max > 10 ? 5 : 0.05)
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    emit('seek', Math.min(props.max, props.value + step))
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    emit('seek', Math.max(0, props.value - step))
  } else if (event.key === 'Home') {
    event.preventDefault()
    emit('seek', 0)
  } else if (event.key === 'End') {
    event.preventDefault()
    emit('seek', props.max)
  }
}
</script>

<template>
  <div
    ref="barEl"
    class="seek"
    :class="{ 'seek--disabled': disabled, 'seek--dragging': dragging }"
    role="slider"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-valuenow="shown"
    :aria-disabled="disabled"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @keydown="onKeydown"
  >
    <span class="seek__track">
      <span class="seek__buffered" :style="{ width: `${bufferedPercent}%` }" />
      <span class="seek__played" :style="{ width: `${playedPercent}%` }">
        <span class="seek__thumb" />
      </span>
    </span>
  </div>
</template>

<style scoped>
.seek {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  height: 22px;
  cursor: pointer;
  touch-action: none;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.seek--disabled {
  cursor: default;
  opacity: 0.55;
}

.seek__track {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: visible;
}

.seek:hover .seek__track,
.seek:focus-visible .seek__track,
.seek--dragging .seek__track {
  height: 6px;
}

.seek__track,
.seek__buffered,
.seek__played {
  transition: height 120ms ease;
}

.seek__buffered {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
}

.seek__played {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent), var(--accent-2));
}

.seek__thumb {
  position: absolute;
  right: 0;
  top: 50%;
  width: 12px;
  height: 12px;
  margin-right: -6px;
  border-radius: 999px;
  background: #fff;
  transform: translateY(-50%) scale(0);
  transition: transform 120ms ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.seek:hover .seek__thumb,
.seek:focus-visible .seek__thumb,
.seek--dragging .seek__thumb {
  transform: translateY(-50%) scale(1);
}

.seek:focus-visible .seek__played {
  box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.3);
}

@media (pointer: coarse) {
  .seek {
    height: 44px;
  }

  .seek__track {
    height: 6px;
  }

  .seek:hover .seek__track,
  .seek:focus-visible .seek__track,
  .seek--dragging .seek__track {
    height: 8px;
  }

  .seek__thumb {
    width: 18px;
    height: 18px;
    margin-right: -9px;
    transform: translateY(-50%) scale(1);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5), 0 0 0 4px rgba(255, 255, 255, 0.12);
  }

  .seek:hover .seek__thumb,
  .seek:focus-visible .seek__thumb,
  .seek--dragging .seek__thumb {
    transform: translateY(-50%) scale(1.15);
  }
}
</style>
