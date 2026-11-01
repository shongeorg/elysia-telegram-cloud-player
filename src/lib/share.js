const TRACK_EXTENSION = /\.(mp3|m4a|ogg|wav|flac|aac|opus)$/i

function normalize(value) {
  return String(value || '')
    .replace(TRACK_EXTENSION, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function slugifyTitle(title) {
  return normalize(title).replace(/\s+/g, '-')
}

export function scoreTrack(track, query) {
  const value = normalize(query)
  if (!value) return 0

  const title = normalize(track?.title)
  const fileName = normalize(track?.fileName)
  const artist = normalize(track?.artist)

  if (title === value) return 100
  if (title.startsWith(`${value} `)) return 90
  if (title.includes(value)) return 80
  if (fileName.includes(value)) return 70
  if (artist === value) return 60
  if (artist.includes(value)) return 50

  return 0
}

export function findTrackByShareValue(tracks, value) {
  const list = Array.isArray(tracks) ? tracks : []
  const raw = String(value || '').trim()
  if (!raw) return null

  const exact = list.find((track) => String(track.id) === raw)
  if (exact) return exact

  let best = null
  let bestScore = 0

  for (const track of list) {
    const score = scoreTrack(track, raw)
    if (score > bestScore) {
      best = track
      bestScore = score
    }
  }

  return bestScore > 0 ? best : null
}

function uniqueSlug(track, tracks) {
  const full = slugifyTitle(track?.title || track?.fileName)
  if (!full) return ''

  const parts = full.split('-').filter(Boolean)

  for (let length = 1; length <= parts.length; length++) {
    const candidate = parts.slice(0, length).join('-')
    const matches = (Array.isArray(tracks) ? tracks : []).filter(
      (item) => scoreTrack(item, candidate) > 0,
    )
    if (matches.length === 1 && String(matches[0].id) === String(track.id)) return candidate
  }

  return full
}

export function buildShareUrl(track, tracks) {
  const base = new URL(import.meta.env.BASE_URL || '/', globalThis.location.origin)
  const slug = uniqueSlug(track, tracks)
  if (!slug) return base.toString()
  base.hash = `name=${encodeURIComponent(slug)}`
  return base.toString()
}

export function readShareValue(hash, search) {
  const hashValue = String(hash || '').replace(/^#/, '')
  if (hashValue) {
    const params = new URLSearchParams(hashValue)
    const value = params.get('track') || params.get('name')
    if (value) return value
    if (!hashValue.includes('=') && !hashValue.startsWith('/')) {
      return decodeURIComponent(hashValue)
    }
  }

  const searchParams = new URLSearchParams(String(search || ''))
  return searchParams.get('track') || searchParams.get('name') || null
}
