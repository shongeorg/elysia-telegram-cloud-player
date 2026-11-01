import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchMusicFiles } from '@/api/musicApi'
import { searchLyrics } from '@/api/lyricsApi'
import { findTrackByShareValue } from '@/lib/share'

const FAVORITES_KEY = 'player:favorites:v1'
const VOLUME_KEY = 'player:volume:v1'
const MUTED_KEY = 'player:muted:v1'
const SHUFFLE_KEY = 'player:shuffle:v1'
const REPEAT_KEY = 'player:repeat:v1'
const TRACK_KEY = 'player:track:v1'
const POSITION_KEY = 'player:position:v1'
const REPEAT_MODES = ['off', 'all', 'one']

const MEDIA_ART_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%237c5cff'/%3E%3Cstop offset='1' stop-color='%23ff5cc7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M27 41V23l14-4v16' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='23' cy='42' r='5' fill='white'/%3E%3Ccircle cx='37' cy='38' r='5' fill='white'/%3E%3C/svg%3E"

function readStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

function readNumber(key, fallback) {
  const raw = readStorage(key)
  if (raw == null || raw === '') return fallback
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function clampVolume(value) {
  if (!Number.isFinite(value)) return 1
  return Math.min(Math.max(value, 0), 1)
}

function readFavorites() {
  const raw = readStorage(FAVORITES_KEY)
  if (!raw) return new Set()
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.map((value) => String(value)))
  } catch {
    return new Set()
  }
}

function readRepeatMode() {
  const raw = readStorage(REPEAT_KEY)
  return REPEAT_MODES.includes(raw) ? raw : 'off'
}

function readSavedPosition(trackId) {
  const raw = readStorage(POSITION_KEY)
  if (!raw || !trackId) return 0

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || String(parsed.id) !== String(trackId)) return 0
    const time = Number(parsed.time)
    return Number.isFinite(time) && time > 0 ? time : 0
  } catch {
    return 0
  }
}

function supportsMediaSession() {
  return (
    typeof navigator !== 'undefined' &&
    'mediaSession' in navigator &&
    typeof MediaMetadata !== 'undefined'
  )
}

export const usePlayerStore = defineStore('player', () => {
  const tracks = ref([])
  const loading = ref(false)
  const loadError = ref(null)
  const playbackError = ref(null)

  const lyrics = ref(null)
  const lyricsLoading = ref(false)
  const lyricsError = ref(null)

  const favorites = ref(readFavorites())
  const queueMode = ref('all')

  const currentTrackId = ref(null)
  const isPlaying = ref(false)
  const isBuffering = ref(false)

  const currentTime = ref(0)
  const buffered = ref(0)
  const duration = ref(0)
  const volume = ref(clampVolume(readNumber(VOLUME_KEY, 1)))
  const muted = ref(readStorage(MUTED_KEY) === '1')
  const shuffle = ref(readStorage(SHUFFLE_KEY) === '1')
  const repeat = ref(readRepeatMode())

  const audio = ref(null)
  let detachAudioListeners = null
  let playRequestSeq = 0
  let lyricsRequestSeq = 0
  let lastPositionWrite = 0
  const failedTrackIds = new Set()

  const currentTrack = computed(() => {
    if (!currentTrackId.value) return null
    return tracks.value.find((track) => track.id === currentTrackId.value) || null
  })

  const queueTracks = computed(() => {
    if (queueMode.value === 'favorites') {
      return tracks.value.filter((track) => favorites.value.has(track.id))
    }
    return tracks.value
  })

  const favoriteTracks = computed(() =>
    tracks.value.filter((track) => favorites.value.has(track.id)),
  )

  const favoritesCount = computed(() => {
    if (tracks.value.length === 0) return favorites.value.size
    return tracks.value.reduce(
      (total, track) => total + (favorites.value.has(track.id) ? 1 : 0),
      0,
    )
  })

  const currentIndex = computed(() => {
    if (!currentTrackId.value) return -1
    return queueTracks.value.findIndex((track) => track.id === currentTrackId.value)
  })

  const currentPosition = computed(() => (currentIndex.value >= 0 ? currentIndex.value + 1 : 0))
  const totalInQueue = computed(() => queueTracks.value.length)

  const playableCount = computed(
    () => queueTracks.value.reduce((total, track) => total + (track.url ? 1 : 0), 0),
  )

  const hasPrev = computed(() => playableCount.value > 0)
  const hasNext = computed(() => playableCount.value > 0)

  function saveFavorites() {
    writeStorage(FAVORITES_KEY, JSON.stringify(Array.from(favorites.value)))
  }

  function isFavorite(id) {
    const key = id != null ? String(id) : ''
    if (!key) return false
    return favorites.value.has(key)
  }

  function toggleFavorite(id) {
    const key = id != null ? String(id) : ''
    if (!key) return
    const next = new Set(favorites.value)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    favorites.value = next
    saveFavorites()
  }

  function clearFavorites() {
    if (favorites.value.size === 0) return
    favorites.value = new Set()
    saveFavorites()
  }

  function pruneFavorites() {
    const known = new Set(tracks.value.map((track) => track.id))
    const next = new Set()
    for (const id of favorites.value) {
      if (known.has(id)) next.add(id)
    }
    if (next.size === favorites.value.size) return
    favorites.value = next
    saveFavorites()
  }

  function setQueueMode(mode) {
    queueMode.value = mode === 'favorites' ? 'favorites' : 'all'
  }

  function toggleQueueMode() {
    setQueueMode(queueMode.value === 'favorites' ? 'all' : 'favorites')
  }

  function isPlayable(track) {
    return Boolean(track?.url) && !failedTrackIds.has(track.id)
  }

  function findPrevPlayableIndex() {
    const start = currentIndex.value
    const list = queueTracks.value
    const from = start === -1 ? list.length : start
    for (let index = from - 1; index >= 0; index--) {
      if (isPlayable(list[index])) return index
    }
    return -1
  }

  function findNextPlayableIndex() {
    const start = currentIndex.value
    const list = queueTracks.value
    for (let index = start + 1; index < list.length; index++) {
      if (isPlayable(list[index])) return index
    }
    return -1
  }

  function findFirstPlayableIndex() {
    const list = queueTracks.value
    for (let index = 0; index < list.length; index++) {
      if (isPlayable(list[index])) return index
    }
    return -1
  }

  function findLastPlayableIndex() {
    const list = queueTracks.value
    for (let index = list.length - 1; index >= 0; index--) {
      if (isPlayable(list[index])) return index
    }
    return -1
  }

  function findRandomPlayableIndex() {
    const list = queueTracks.value
    const candidates = []
    for (let index = 0; index < list.length; index++) {
      if (!isPlayable(list[index])) continue
      if (list[index].id === currentTrackId.value) continue
      candidates.push(index)
    }
    if (candidates.length === 0) return -1
    return candidates[Math.floor(Math.random() * candidates.length)]
  }

  function getAudioElement() {
    if (audio.value) return audio.value

    const element = new Audio()
    element.preload = 'metadata'
    element.volume = volume.value
    element.muted = muted.value
    detachAudioListeners = attachAudioListeners(element)
    audio.value = element
    return element
  }

  function ensureAudioForTrack(track) {
    if (!track || !track.url) return null

    const element = getAudioElement()
    if (element.dataset.trackId === track.id && element.getAttribute('src') === track.url) {
      return element
    }

    try {
      element.pause()
    } catch {}

    element.dataset.trackId = track.id
    element.src = track.url
    element.volume = volume.value
    element.muted = muted.value
    return element
  }

  function stopAndCleanupAudio() {
    playRequestSeq++
    const element = audio.value

    if (element) {
      try {
        element.pause()
      } catch {}

      try {
        element.removeAttribute('src')
        element.load()
        delete element.dataset.trackId
      } catch {}
    }

    isPlaying.value = false
    isBuffering.value = false
    currentTime.value = 0
    buffered.value = 0
    duration.value = 0
    writeStorage(TRACK_KEY, '')
    writeStorage(POSITION_KEY, '')
  }

  function persistPosition() {
    const element = audio.value
    const trackId = currentTrackId.value
    if (!element || !trackId) return

    const time = Number.isFinite(element.currentTime) ? element.currentTime : 0
    writeStorage(POSITION_KEY, JSON.stringify({ id: trackId, time }))
  }

  function restoreLastTrack() {
    if (currentTrackId.value) return

    const savedId = readStorage(TRACK_KEY)
    if (!savedId) return

    const track = tracks.value.find((item) => item.id === savedId)
    if (!track || !track.url) return

    currentTrackId.value = track.id
    const element = ensureAudioForTrack(track)
    updateMediaMetadata(track)
    setMediaPlaybackState('paused')
    void loadLyrics(track)

    const savedTime = readSavedPosition(track.id)
    if (!element || savedTime <= 0) return

    const applyTime = () => {
      try {
        element.currentTime = savedTime
        currentTime.value = savedTime
        updatePositionState()
      } catch {}
    }

    if (element.readyState >= 1) applyTime()
    else element.addEventListener('loadedmetadata', applyTime, { once: true })
  }

  function isIgnorablePlayError(error) {
    const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : ''
    const message =
      error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : String(error || '')

    if (name === 'AbortError') return true
    if (name === 'NotAllowedError') return true
    if (message.includes('play() request was interrupted')) return true
    if (message.includes('The play() request was interrupted by a call to pause()')) return true

    return false
  }

  function updatePositionState() {
    if (!supportsMediaSession()) return
    if (typeof navigator.mediaSession.setPositionState !== 'function') return
    const audioEl = audio.value
    if (!audioEl) return
    const total = Number.isFinite(audioEl.duration) ? audioEl.duration : duration.value
    if (!Number.isFinite(total) || total <= 0) return
    const position = Math.min(
      Math.max(Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0, 0),
      total,
    )
    const playbackRate =
      Number.isFinite(audioEl.playbackRate) && audioEl.playbackRate > 0 ? audioEl.playbackRate : 1
    try {
      navigator.mediaSession.setPositionState({ duration: total, playbackRate, position })
    } catch {}
  }

  function setMediaPlaybackState(state) {
    if (!supportsMediaSession()) return
    try {
      navigator.mediaSession.playbackState = state
    } catch {}
  }

  function updateMediaMetadata(track) {
    if (!supportsMediaSession() || !track) return
    const artwork = track.coverUrl
      ? [{ src: track.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
      : [{ src: MEDIA_ART_FALLBACK, sizes: '64x64', type: 'image/svg+xml' }]
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist || 'Cloud Player',
        album: track.album || 'Telegram Storage',
        artwork,
      })
    } catch {}
  }

  async function handleTrackEnded() {
    if (repeat.value === 'one') {
      if (!audio.value) return
      try {
        audio.value.currentTime = 0
        await audio.value.play()
      } catch {}
      return
    }
    await playNext()
  }

  async function handleAudioError() {
    isPlaying.value = false
    isBuffering.value = false
    setMediaPlaybackState('none')

    const track = currentTrack.value
    if (track) failedTrackIds.add(track.id)
    playbackError.value = track ? `Could not play "${track.title}"` : 'Audio playback error'

    const nextIndex = shuffle.value ? findRandomPlayableIndex() : findNextPlayableIndex()
    if (nextIndex === -1) return
    await playTrack(queueTracks.value[nextIndex].id)
  }

  function attachAudioListeners(audioEl) {
    const onPlay = () => {
      isPlaying.value = true
      isBuffering.value = false
      playbackError.value = null
      const trackId = audioEl.dataset.trackId
      if (trackId) failedTrackIds.delete(trackId)
      setMediaPlaybackState('playing')
      updatePositionState()
    }
    const onPause = () => {
      isPlaying.value = false
      setMediaPlaybackState('paused')
      persistPosition()
    }
    const onEnded = () => {
      isPlaying.value = false
      void handleTrackEnded()
    }
    const onLoadedMetadata = () => {
      duration.value = Number.isFinite(audioEl.duration) ? audioEl.duration : 0
      updatePositionState()
    }
    const onDurationChange = () => {
      duration.value = Number.isFinite(audioEl.duration) ? audioEl.duration : 0
    }
    const onTimeUpdate = () => {
      currentTime.value = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0
      updatePositionState()

      const now = Date.now()
      if (now - lastPositionWrite >= 4000) {
        lastPositionWrite = now
        persistPosition()
      }
    }
    const onSeeked = () => {
      currentTime.value = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0
      updatePositionState()
    }
    const onProgress = () => {
      const ranges = audioEl.buffered
      if (!ranges || ranges.length === 0) return
      const total = Number.isFinite(audioEl.duration) ? audioEl.duration : duration.value
      if (!total) return
      buffered.value = Math.min(ranges.end(ranges.length - 1), total)
    }
    const onWaiting = () => {
      isBuffering.value = true
    }
    const onPlaying = () => {
      isBuffering.value = false
      setMediaPlaybackState('playing')
    }
    const onVolumeChange = () => {
      volume.value = audioEl.volume
      muted.value = audioEl.muted
      writeStorage(VOLUME_KEY, String(audioEl.volume))
      writeStorage(MUTED_KEY, audioEl.muted ? '1' : '0')
    }
    const onError = () => {
      void handleAudioError()
    }

    audioEl.addEventListener('play', onPlay)
    audioEl.addEventListener('pause', onPause)
    audioEl.addEventListener('ended', onEnded)
    audioEl.addEventListener('loadedmetadata', onLoadedMetadata)
    audioEl.addEventListener('durationchange', onDurationChange)
    audioEl.addEventListener('timeupdate', onTimeUpdate)
    audioEl.addEventListener('seeked', onSeeked)
    audioEl.addEventListener('progress', onProgress)
    audioEl.addEventListener('waiting', onWaiting)
    audioEl.addEventListener('playing', onPlaying)
    audioEl.addEventListener('volumechange', onVolumeChange)
    audioEl.addEventListener('error', onError)

    return () => {
      audioEl.removeEventListener('play', onPlay)
      audioEl.removeEventListener('pause', onPause)
      audioEl.removeEventListener('ended', onEnded)
      audioEl.removeEventListener('loadedmetadata', onLoadedMetadata)
      audioEl.removeEventListener('durationchange', onDurationChange)
      audioEl.removeEventListener('timeupdate', onTimeUpdate)
      audioEl.removeEventListener('seeked', onSeeked)
      audioEl.removeEventListener('progress', onProgress)
      audioEl.removeEventListener('waiting', onWaiting)
      audioEl.removeEventListener('playing', onPlaying)
      audioEl.removeEventListener('volumechange', onVolumeChange)
      audioEl.removeEventListener('error', onError)
    }
  }

  async function loadTracks(force = false) {
    if (loading.value) return
    if (!force && tracks.value.length > 0) return

    loading.value = true
    loadError.value = null

    try {
      tracks.value = await fetchMusicFiles()
      pruneFavorites()
      restoreLastTrack()
      if (currentTrackId.value && !currentTrack.value) {
        stopAndCleanupAudio()
        currentTrackId.value = null
      }
    } catch (error) {
      tracks.value = []
      loadError.value = error instanceof Error ? error.message : 'Failed to load music'
    } finally {
      loading.value = false
    }
  }

  function cleanLyricsTitle(title) {
    return String(title || '')
      .replace(/\.(mp3|m4a|ogg|wav|flac|aac|opus)$/i, '')
      .replace(/^\s*\d{1,3}[\s._-]+/, '')
      .replace(/\((?:[^)]*zvuk[^)]*|[^)]*\.(?:net|com|ru|org)[^)]*)\)/gi, '')
      .replace(/\[[^\]]*(?:zvuk|\.net|\.com|\.ru|\.org)[^\]]*\]/gi, '')
      .trim()
  }

  async function loadLyrics(track, force = false) {
    const requestId = ++lyricsRequestSeq
    lyricsError.value = null

    if (!track) {
      lyrics.value = null
      lyricsLoading.value = false
      return
    }

    const title = cleanLyricsTitle(track.title)
    const artist = track.artist ? String(track.artist).trim() : ''

    if (!title) {
      lyrics.value = null
      lyricsLoading.value = false
      return
    }

    lyricsLoading.value = true
    lyrics.value = null

    try {
      const result = await searchLyrics({
        trackName: title,
        artistName: artist,
        durationSec: track.duration,
        force,
      })
      if (requestId !== lyricsRequestSeq) return

      lyrics.value = result
      if (!result) lyricsError.value = 'Lyrics not found'
    } catch {
      if (requestId === lyricsRequestSeq) {
        lyrics.value = null
        lyricsError.value = 'Could not load lyrics'
      }
    } finally {
      if (requestId === lyricsRequestSeq) lyricsLoading.value = false
    }
  }

  async function refreshSyncedLyrics(track) {
    if (!track) return null

    const current = lyrics.value
    if (!Array.isArray(current) || current.length === 0) return null
    if (current.some((line) => line.time !== null)) return null

    const title = cleanLyricsTitle(track.title)
    if (!title) return null

    const artist = track.artist ? String(track.artist).trim() : ''
    const result = await searchLyrics({
      trackName: title,
      artistName: artist,
      durationSec: track.duration,
      force: true,
      syncedOnly: true,
    })

    if (!Array.isArray(result) || result.length === 0) return null
    if (!result.some((line) => line.time !== null)) return null
    if (currentTrackId.value !== String(track.id)) return null
    if (lyrics.value !== current) return null

    lyrics.value = result
    return result
  }

  async function playTrack(id) {
    const nextId = id != null ? String(id) : null
    if (!nextId) return

    if (currentTrackId.value !== nextId) {
      currentTrackId.value = nextId
      stopAndCleanupAudio()
    }

    const track = currentTrack.value
    if (!track || !track.url) return

    playbackError.value = null
    const audioEl = ensureAudioForTrack(track)
    if (!audioEl) return

    updateMediaMetadata(track)
    writeStorage(TRACK_KEY, track.id)
    lastPositionWrite = 0
    void loadLyrics(track)

    const requestId = ++playRequestSeq

    try {
      const total = Number.isFinite(audioEl.duration) ? audioEl.duration : duration.value
      if (audioEl.ended || (total > 0 && audioEl.currentTime >= total - 0.05)) {
        audioEl.currentTime = 0
      }
    } catch {}

    try {
      await audioEl.play()
    } catch (error) {
      if (requestId !== playRequestSeq) return
      if (isIgnorablePlayError(error)) return
      isPlaying.value = false
      playbackError.value = error instanceof Error ? error.message : 'Audio play failed'
    }
  }

  async function playSharedTrack(value) {
    const track = findTrackByShareValue(tracks.value, value)
    if (!track) return null
    setQueueMode('all')
    await playTrack(track.id)
    return track
  }

  async function playPrev() {
    if (audio.value && audio.value.currentTime > 3) {
      seekTo(0)
      return
    }

    let prevIndex = findPrevPlayableIndex()
    if (prevIndex === -1 && repeat.value === 'all') prevIndex = findLastPlayableIndex()
    if (prevIndex === -1) {
      seekTo(0)
      return
    }

    await playTrack(queueTracks.value[prevIndex].id)
  }

  async function playNext() {
    let nextIndex = shuffle.value ? findRandomPlayableIndex() : findNextPlayableIndex()
    if (nextIndex === -1) {
      if (repeat.value !== 'all') return
      nextIndex = findFirstPlayableIndex()
    }
    if (nextIndex === -1) return

    await playTrack(queueTracks.value[nextIndex].id)
  }

  async function togglePlay() {
    const track = currentTrack.value
    if (!track || !track.url) return

    playbackError.value = null
    ensureAudioForTrack(track)

    const audioEl = audio.value
    if (!audioEl) return

    if (audioEl.paused) {
      const requestId = ++playRequestSeq
      try {
        await audioEl.play()
      } catch (error) {
        if (requestId !== playRequestSeq) return
        if (isIgnorablePlayError(error)) return
        isPlaying.value = false
        playbackError.value = error instanceof Error ? error.message : 'Audio play failed'
      }
    } else {
      audioEl.pause()
    }
  }

  function seekTo(timeSeconds) {
    const audioEl = audio.value
    if (!audioEl) return
    const next = Number(timeSeconds)
    if (!Number.isFinite(next)) return

    const max = Number.isFinite(audioEl.duration) ? audioEl.duration : duration.value
    const clamped = Math.min(Math.max(next, 0), max || 0)

    audioEl.currentTime = clamped
    currentTime.value = clamped
    updatePositionState()
  }

  function seekBy(offsetSeconds) {
    const offset = Number(offsetSeconds)
    if (!Number.isFinite(offset)) return
    seekTo(currentTime.value + offset)
  }

  function setVolume(nextVolume) {
    const next = Number(nextVolume)
    if (!Number.isFinite(next)) return
    volume.value = clampVolume(next)

    if (audio.value) {
      audio.value.volume = volume.value
      if (volume.value > 0 && audio.value.muted) audio.value.muted = false
    }

    writeStorage(VOLUME_KEY, String(volume.value))
  }

  function toggleMuted() {
    muted.value = !muted.value
    if (audio.value) audio.value.muted = muted.value
    writeStorage(MUTED_KEY, muted.value ? '1' : '0')
  }

  function toggleShuffle() {
    shuffle.value = !shuffle.value
    writeStorage(SHUFFLE_KEY, shuffle.value ? '1' : '0')
  }

  function cycleRepeat() {
    const index = REPEAT_MODES.indexOf(repeat.value)
    repeat.value = REPEAT_MODES[(index + 1) % REPEAT_MODES.length]
    writeStorage(REPEAT_KEY, repeat.value)
  }

  function registerMediaSessionHandlers() {
    if (!supportsMediaSession()) return
    if (typeof navigator.mediaSession.setActionHandler !== 'function') return

    const handlers = {
      play: () => {
        const audioEl = audio.value
        if (!audioEl) {
          if (currentTrack.value?.url) void playTrack(currentTrack.value.id)
          return
        }
        if (audioEl.paused) audioEl.play().catch(() => {})
      },
      pause: () => {
        const audioEl = audio.value
        if (audioEl && !audioEl.paused) audioEl.pause()
      },
      previoustrack: () => {
        void playPrev()
      },
      nexttrack: () => {
        void playNext()
      },
      seekbackward: (details) => {
        seekBy(-(details?.seekOffset || 10))
      },
      seekforward: (details) => {
        seekBy(details?.seekOffset || 10)
      },
      seekto: (details) => {
        if (typeof details?.seekTime !== 'number') return
        seekTo(details.seekTime)
      },
    }

    for (const [action, handler] of Object.entries(handlers)) {
      try {
        navigator.mediaSession.setActionHandler(action, handler)
      } catch {}
    }
  }

  registerMediaSessionHandlers()

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('pagehide', persistPosition)
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') persistPosition()
    })
  }

  return {
    tracks,
    loading,
    loadError,
    playbackError,
    favorites,
    favoriteTracks,
    favoritesCount,
    queueMode,
    queueTracks,
    currentTrackId,
    currentTrack,
    currentIndex,
    currentPosition,
    totalInQueue,
    isPlaying,
    isBuffering,
    currentTime,
    buffered,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    lyrics,
    lyricsLoading,
    lyricsError,
    hasPrev,
    hasNext,
    audio,
    loadTracks,
    setQueueMode,
    toggleQueueMode,
    playTrack,
    playSharedTrack,
    playPrev,
    playNext,
    togglePlay,
    isFavorite,
    toggleFavorite,
    clearFavorites,
    seekTo,
    seekBy,
    setVolume,
    toggleMuted,
    toggleShuffle,
    cycleRepeat,
    loadLyrics,
    refreshSyncedLyrics,
    stopAndCleanupAudio,
  }
})
