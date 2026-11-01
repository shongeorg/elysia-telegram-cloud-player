const DEFAULT_MUSIC_API_URL = 'https://elysia-telegram-cloude-storage.vercel.app'

export function getMusicApiBaseUrl() {
  const baseUrl = import.meta.env.VITE_MUSIC_API_URL || DEFAULT_MUSIC_API_URL
  return String(baseUrl).replace(/\/+$/, '')
}

export function getCoverUrl(id) {
  if (id == null || id === '') return null
  return `${getMusicApiBaseUrl()}/api/cover/${encodeURIComponent(String(id))}`
}

function toFiniteNumber(value) {
  if (value == null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function cleanFileName(fileName) {
  return String(fileName || '')
    .replace(/\.(mp3|m4a|ogg|wav|flac|aac|opus)$/i, '')
    .replace(/^\s*\d{1,3}[\s._-]+/, '')
    .trim()
}

function normalizeMusicFile(file, index) {
  const id = file?.id != null ? String(file.id) : String(index)
  const fileName = file?.file_name ? String(file.file_name) : ''
  const durationMs = toFiniteNumber(file?.duration_ms)
  const hasCover = Boolean(file?.has_cover)
  const title = (file?.title ? String(file.title).trim() : '') || cleanFileName(fileName) || 'Untitled'

  return {
    id,
    title,
    artist: file?.artist ? String(file.artist) : null,
    album: file?.album ? String(file.album) : null,
    genre: file?.genre ? String(file.genre) : null,
    year: toFiniteNumber(file?.year),
    duration: durationMs != null && durationMs > 0 ? durationMs / 1000 : null,
    hasCover,
    coverUrl: hasCover ? getCoverUrl(id) : null,
    url: file?.download_url ? String(file.download_url) : null,
    fileName,
    mimeType: file?.mime_type ? String(file.mime_type) : null,
    fileSize: toFiniteNumber(file?.file_size),
  }
}

export async function fetchMusicFiles() {
  const apiUrl = `${getMusicApiBaseUrl()}/api/music`

  const res = await fetch(apiUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    throw new Error(`Failed to load music (${res.status})`)
  }

  const data = await res.json()
  if (!Array.isArray(data)) {
    throw new Error('Unexpected /api/music response')
  }

  return data.map(normalizeMusicFile)
}
