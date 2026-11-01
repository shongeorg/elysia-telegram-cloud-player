const BASE_URL = 'https://lrclib.net/api'
const MEGALOBIZ_URL = 'https://api.megalobiz.com/api/public/v1'
const FALLBACK_URL = 'https://api.lyrics.ovh/v1'
const CACHE_LIMIT = 200
const STORAGE_PREFIX = 'player:lyrics:v2:'
const FALLBACK_TTL = 6 * 60 * 60 * 1000
const cache = new Map()

function parseLRC(text) {
  if (!text) return null

  const lines = []
  const regex = /\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)/g
  let match

  while ((match = regex.exec(text)) !== null) {
    const minutes = Number.parseInt(match[1], 10)
    const seconds = Number.parseFloat(match[2])
    const value = match[3].trim()
    const time = minutes * 60 + seconds
    if (!value || !Number.isFinite(time)) continue
    lines.push({ time, text: value })
  }

  if (lines.length === 0) return null
  return lines.sort((left, right) => left.time - right.time)
}

function toPlainLines(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ time: null, text: line }))
}

function cleanTitle(title) {
  return String(title || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function cacheKey(artist, track) {
  return `${String(artist || '').toLowerCase()}|${String(track || '').toLowerCase()}`
}

function readStored(key) {
  try {
    const raw = globalThis.localStorage?.getItem(`${STORAGE_PREFIX}${key}`)
    if (!raw) return undefined
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.lines) || parsed.lines.length === 0) return undefined
    return parsed
  } catch {
    return undefined
  }
}

function writeStored(key, lines, source) {
  try {
    const payload = { lines, source, at: Date.now() }
    globalThis.localStorage?.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(payload))
  } catch {}
}

function remember(key, value) {
  if (cache.size >= CACHE_LIMIT) {
    const firstKey = cache.keys().next().value
    cache.delete(firstKey)
  }
  cache.set(key, value)
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function requestLrclib(params) {
  const url = `${BASE_URL}/search?${params}`
  const options = { headers: { Accept: 'application/json' } }

  let response = await fetch(url, options)
  if (!response.ok && (response.status === 429 || response.status >= 500)) {
    await delay(700)
    response = await fetch(url, options)
  }

  return response
}

async function searchLrclib(track, artist, syncedOnly = false) {
  const params = new URLSearchParams()
  params.set('track_name', track)
  if (artist) params.set('artist_name', artist)

  let data = null

  try {
    const response = await requestLrclib(params)
    if (!response.ok) return { reachable: false, lines: null, synced: false }
    data = await response.json()
  } catch {
    return { reachable: false, lines: null, synced: false }
  }

  if (!Array.isArray(data) || data.length === 0) {
    return { reachable: true, lines: null, synced: false }
  }

  for (const item of data) {
    if (!item?.syncedLyrics) continue
    const parsed = parseLRC(item.syncedLyrics)
    if (parsed) return { reachable: true, lines: parsed, synced: true }
  }

  if (syncedOnly) return { reachable: true, lines: null, synced: false }

  const plain = data.find((item) => item?.plainLyrics)
  if (plain) {
    return { reachable: true, lines: toPlainLines(plain.plainLyrics), synced: false }
  }

  return { reachable: true, lines: null, synced: false }
}

async function searchMegalobiz(track, artist, durationSec) {
  const params = new URLSearchParams()
  params.set('title', track)
  if (artist) params.set('artist', artist)
  if (Number.isFinite(durationSec) && durationSec > 0) {
    params.set('duration', String(Math.round(durationSec)))
  }

  let response
  try {
    response = await fetch(`${MEGALOBIZ_URL}/search?${params}`, {
      headers: { Accept: 'application/json' },
    })
  } catch {
    return { reachable: false, lines: null }
  }

  if (!response.ok) return { reachable: false, lines: null }

  let data
  try {
    data = await response.json()
  } catch {
    return { reachable: false, lines: null }
  }

  const results = Array.isArray(data?.results) ? data.results : []
  const candidates = results
    .filter((item) => {
      if (!item || !item.id) return false
      const diff = Number(item.duration_diff)
      if (Number.isFinite(diff) && diff > 6) return false
      const score = Number(item.score)
      if (Number.isFinite(score) && score < 0.5) return false
      return true
    })
    .slice(0, 3)

  for (const item of candidates) {
    const lrcUrl = item.lrc_url || `${MEGALOBIZ_URL}/lrc/${item.id}?format=lrc`
    try {
      const lrcResponse = await fetch(lrcUrl, { headers: { Accept: 'text/plain' } })
      if (!lrcResponse.ok) continue
      const text = await lrcResponse.text()
      const parsed = parseLRC(text)
      if (parsed) return { reachable: true, lines: parsed }
    } catch {}
  }

  return { reachable: true, lines: null }
}

async function searchFallback(track, artist) {
  if (!artist) return null

  const titles = [track, cleanTitle(track)].filter(
    (value, index, list) => value && list.indexOf(value) === index,
  )

  for (const title of titles) {
    const url = `${FALLBACK_URL}/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`

    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!response.ok) continue
      const data = await response.json()
      const lines = toPlainLines(data?.lyrics)
      if (lines.length > 0) return lines
    } catch {}
  }

  return null
}

export async function searchLyrics({
  trackName,
  artistName,
  durationSec,
  force = false,
  syncedOnly = false,
}) {
  const track = String(trackName || '').trim()
  if (!track) return null

  const artist = String(artistName || '').trim()
  const key = cacheKey(artist, track)

  let staleFallback = null

  if (!force) {
    if (cache.has(key)) return cache.get(key)

    const stored = readStored(key)
    if (stored) {
      const isFresh = stored.source !== 'fallback' || Date.now() - stored.at < FALLBACK_TTL
      if (isFresh) {
        remember(key, stored.lines)
        return stored.lines
      }
      staleFallback = stored.lines
    }
  }

  let result = null
  let source = null
  let reachable = false
  let synced = false

  const primary = await searchLrclib(track, artist, syncedOnly)
  reachable = primary.reachable
  result = primary.lines
  synced = primary.synced
  if (result) source = synced ? 'lrclib' : 'lrclib-plain'

  if (!result && artist) {
    const secondary = await searchLrclib(track, '', syncedOnly)
    reachable = reachable || secondary.reachable
    if (secondary.lines) {
      result = secondary.lines
      synced = secondary.synced
      source = synced ? 'lrclib' : 'lrclib-plain'
    }
  }

  if (!synced) {
    const megalobiz = await searchMegalobiz(track, artist, durationSec)
    reachable = reachable || megalobiz.reachable
    if (megalobiz.lines) {
      result = megalobiz.lines
      synced = true
      source = 'megalobiz'
    }
  }

  if (!result && !syncedOnly) {
    result = await searchFallback(track, artist)
    if (result) source = 'fallback'
  }

  if (result) {
    remember(key, result)
    writeStored(key, result, source)
    return result
  }

  if (syncedOnly) return null

  if (staleFallback) {
    remember(key, staleFallback)
    return staleFallback
  }

  if (reachable) {
    remember(key, null)
  }

  return null
}
