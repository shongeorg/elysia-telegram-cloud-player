import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { fetchMusicFiles } from '@/api/musicApi'
import { searchLyrics } from '@/api/lyricsApi'

export const usePlayerStore = defineStore('player', () => {
  const tracks = ref([])
  const loading = ref(false)
  const error = ref(null)

  const lyrics = ref(null) // [{ time, text }] | null
  const lyricsLoading = ref(false)

  const favorites = ref(new Set())

  const queueMode = ref('all') // 'all' | 'favorites'

  const currentTrackId = ref(null)
  const isPlaying = ref(false)

  const currentTime = ref(0)
  const duration = ref(0)
  const volume = ref(1)
  const muted = ref(false)

  const audio = ref(null)
  let detachAudioListeners = null
  let playRequestSeq = 0

  const currentTrack = computed(() => {
    if (!currentTrackId.value) return null
    return tracks.value.find((t) => t.id === currentTrackId.value) || null
  })

  const queueTracks = computed(() => {
    if (queueMode.value === 'favorites') {
      const fav = favorites.value
      if (!fav || fav.size === 0) return []
      return tracks.value.filter((t) => fav.has(String(t.id)))
    }
    return tracks.value
  })

  const currentIndex = computed(() => {
    if (!currentTrackId.value) return -1
    return queueTracks.value.findIndex((t) => t.id === currentTrackId.value)
  })

  const currentPosition = computed(() => {
    const idx = currentIndex.value
    return idx >= 0 ? idx + 1 : 0
  })

  const totalInQueue = computed(() => queueTracks.value.length)

  const playableCount = computed(() => queueTracks.value.reduce((acc, t) => acc + (t?.url ? 1 : 0), 0))
  const hasPrev = computed(() => Boolean(currentTrackId.value) && playableCount.value > 0)
  const hasNext = computed(() => Boolean(currentTrackId.value) && playableCount.value > 0)

  const favoritesCount = computed(() => favorites.value.size)

  function loadFavoritesFromStorage() {
    try {
      const raw = localStorage.getItem('player:favorites:v1')
      if (!raw) return
      const arr = JSON.parse(raw)
      if (!Array.isArray(arr)) return
      favorites.value = new Set(arr.map((x) => String(x)))
    } catch {
      // ignore
    }
  }

  function saveFavoritesToStorage() {
    try {
      localStorage.setItem('player:favorites:v1', JSON.stringify(Array.from(favorites.value)))
    } catch {
      // ignore
    }
  }

  function isFavorite(id) {
    const key = id != null ? String(id) : ''
    if (!key) return false
    return favorites.value.has(key)
  }

  function toggleFavorite(id) {
    const key = id != null ? String(id) : ''
    if (!key) return
    if (favorites.value.has(key)) favorites.value.delete(key)
    else favorites.value.add(key)
    // Force update (Set is mutable)
    favorites.value = new Set(favorites.value)
    saveFavoritesToStorage()
  }

  function setQueueMode(mode) {
    const next = mode === 'favorites' ? 'favorites' : 'all'
    queueMode.value = next
  }

  function ensureAudioForTrack(track) {
    if (!track || !track.url) return null

    if (audio.value && audio.value.src === track.url) return audio.value

    stopAndCleanupAudio()

    const nextAudio = new Audio(track.url)
    nextAudio.preload = 'metadata'
    nextAudio.volume = volume.value
    nextAudio.muted = muted.value

    detachAudioListeners = attachAudioListeners(nextAudio)
    audio.value = nextAudio
    return nextAudio
  }

  function stopAndCleanupAudio() {
    playRequestSeq++
    if (detachAudioListeners) {
      detachAudioListeners()
      detachAudioListeners = null
    }

    if (audio.value) {
      try {
        audio.value.pause()
      } catch {
        // ignore
      }

      try {
        audio.value.src = ''
        audio.value.load()
      } catch {
        // ignore
      }
    }

    audio.value = null
    isPlaying.value = false
    currentTime.value = 0
    duration.value = 0
  }

  function isIgnorablePlayError(e) {
    const name = e && typeof e === 'object' && 'name' in e ? String(e.name) : ''
    const message = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e || '')

    // Happens on fast track switching / rapid pause->play toggles.
    if (name === 'AbortError') return true
    if (message.includes('play() request was interrupted')) return true
    if (message.includes('The play() request was interrupted by a call to pause()')) return true

    return false
  }

  function attachAudioListeners(audioEl) {
    const onPlay = () => {
      isPlaying.value = true
    }
    const onPause = () => {
      isPlaying.value = false
    }
    const onEnded = () => {
      isPlaying.value = false
      // Standard player behavior: try to move to next track if available.
      // (If no next, just stop.)
      void playNext()
    }
    const onLoadedMetadata = () => {
      duration.value = Number.isFinite(audioEl.duration) ? audioEl.duration : 0
    }
    const onTimeUpdate = () => {
      currentTime.value = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0
    }
    const onVolumeChange = () => {
      volume.value = audioEl.volume
      muted.value = audioEl.muted
    }
    const onError = () => {
      isPlaying.value = false
      error.value = 'Audio playback error'
    }

    audioEl.addEventListener('play', onPlay)
    audioEl.addEventListener('pause', onPause)
    audioEl.addEventListener('ended', onEnded)
    audioEl.addEventListener('loadedmetadata', onLoadedMetadata)
    audioEl.addEventListener('timeupdate', onTimeUpdate)
    audioEl.addEventListener('volumechange', onVolumeChange)
    audioEl.addEventListener('error', onError)

    return () => {
      audioEl.removeEventListener('play', onPlay)
      audioEl.removeEventListener('pause', onPause)
      audioEl.removeEventListener('ended', onEnded)
      audioEl.removeEventListener('loadedmetadata', onLoadedMetadata)
      audioEl.removeEventListener('timeupdate', onTimeUpdate)
      audioEl.removeEventListener('volumechange', onVolumeChange)
      audioEl.removeEventListener('error', onError)
    }
  }

  function findPrevPlayableIndex() {
    const start = currentIndex.value
    if (start <= 0) return -1
    for (let i = start - 1; i >= 0; i--) {
      if (queueTracks.value[i]?.url) return i
    }
    return -1
  }

  function findNextPlayableIndex() {
    const start = currentIndex.value
    if (start === -1) return -1
    for (let i = start + 1; i < queueTracks.value.length; i++) {
      if (queueTracks.value[i]?.url) return i
    }
    return -1
  }

  function findFirstPlayableIndex() {
    for (let i = 0; i < queueTracks.value.length; i++) {
      if (queueTracks.value[i]?.url) return i
    }
    return -1
  }

  function findLastPlayableIndex() {
    for (let i = queueTracks.value.length - 1; i >= 0; i--) {
      if (queueTracks.value[i]?.url) return i
    }
    return -1
  }

  async function loadTracks() {
    loading.value = true
    error.value = null
    try {
      if (favorites.value.size === 0) loadFavoritesFromStorage()
      tracks.value = await fetchMusicFiles()
    } catch (e) {
      tracks.value = []
      error.value = e instanceof Error ? e.message : 'Failed to load music'
    } finally {
      loading.value = false
    }
  }

  async function loadLyrics(track) {
    if (!track || !track.title) {
      lyrics.value = null
      return
    }

    lyricsLoading.value = true
    lyrics.value = null

    try {
      // Parse title: "01 Artist - Track.mp3" -> { artist: "Artist", track: "Track" }
      const cleaned = track.title
        .replace(/^\d+\s*/, '')        // remove leading number "01 "
        .replace(/\.\w{2,4}$/, '')     // remove extension ".mp3"
        .trim()

      let artistName = ''
      let trackName = cleaned

      if (cleaned.includes(' - ')) {
        const parts = cleaned.split(' - ')
        artistName = parts[0].trim()
        trackName = parts.slice(1).join(' - ').trim()
      }

      console.log('[lyrics] parsed:', { artistName, trackName, original: track.title })

      let result = await searchLyrics({ trackName, artistName })

      // Fallback: search by track name only
      if (!result && trackName) {
        console.log('[lyrics] retry with track name only:', trackName)
        result = await searchLyrics({ trackName, artistName: '' })
      }

      lyrics.value = result
    } catch {
      lyrics.value = null
    } finally {
      lyricsLoading.value = false
    }
  }

  function selectTrack(id) {
    const nextId = id != null ? String(id) : null
    if (!nextId) return

    if (currentTrackId.value === nextId) return

    currentTrackId.value = nextId
    stopAndCleanupAudio()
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

    error.value = null
    loadLyrics(track)

    const audioEl = ensureAudioForTrack(track)
    if (!audioEl) return

    const requestId = ++playRequestSeq

    try {
      const d = Number.isFinite(audioEl.duration) ? audioEl.duration : duration.value
      if (audioEl.ended || (d > 0 && audioEl.currentTime >= d - 0.05)) {
        audioEl.currentTime = 0
      }
    } catch {
      // ignore
    }

    try {
      await audioEl.play()
    } catch (e) {
      if (requestId !== playRequestSeq) return
      if (isIgnorablePlayError(e)) return
      isPlaying.value = false
      error.value = e instanceof Error ? e.message : 'Audio play failed'
    }
  }

  async function playPrev() {
    let prevIndex = findPrevPlayableIndex()
    if (prevIndex === -1) prevIndex = findLastPlayableIndex()
    if (prevIndex === -1) return
    await playTrack(queueTracks.value[prevIndex].id)
  }

  async function playNext() {
    let nextIndex = findNextPlayableIndex()
    if (nextIndex === -1) nextIndex = findFirstPlayableIndex()
    if (nextIndex === -1) return
    await playTrack(queueTracks.value[nextIndex].id)
  }

  async function togglePlay() {
    const track = currentTrack.value
    if (!track || !track.url) return

    error.value = null

    ensureAudioForTrack(track)

    if (!audio.value) return

    if (audio.value.paused) {
      const requestId = ++playRequestSeq
      try {
        await audio.value.play()
      } catch (e) {
        if (requestId !== playRequestSeq) return
        if (isIgnorablePlayError(e)) return
        isPlaying.value = false
        error.value = e instanceof Error ? e.message : 'Audio play failed'
      }
    } else {
      audio.value.pause()
    }
  }

  function seekTo(timeSeconds) {
    if (!audio.value) return
    const next = Number(timeSeconds)
    if (!Number.isFinite(next)) return

    const max = Number.isFinite(audio.value.duration) ? audio.value.duration : duration.value
    const clamped = Math.min(Math.max(next, 0), max || 0)

    audio.value.currentTime = clamped
    currentTime.value = clamped
  }

  function setVolume(nextVolume) {
    const v = Number(nextVolume)
    if (!Number.isFinite(v)) return
    volume.value = Math.min(Math.max(v, 0), 1)

    if (audio.value) {
      audio.value.volume = volume.value
    }
  }

  function toggleMuted() {
    muted.value = !muted.value
    if (audio.value) {
      audio.value.muted = muted.value
    }
  }

  return {
    tracks,
    loading,
    error,
    favorites,
    favoritesCount,
    queueMode,
    queueTracks,
    currentTrackId,
    currentTrack,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    lyrics,
    lyricsLoading,
    hasPrev,
    hasNext,
    currentPosition,
    totalInQueue,
    audio,
    loadTracks,
    setQueueMode,
    selectTrack,
    playTrack,
    playPrev,
    playNext,
    togglePlay,
    isFavorite,
    toggleFavorite,
    seekTo,
    setVolume,
    toggleMuted,
    stopAndCleanupAudio,
    loadLyrics,
  }
})
