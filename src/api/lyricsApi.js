const BASE_URL = 'https://lrclib.net/api'

function parseLRC(lrcText) {
  if (!lrcText) return null

  const lines = []
  const regex = /\[(\d{2}):(\d{2}(?:\.\d+))\](.*)/g
  let match

  while ((match = regex.exec(lrcText)) !== null) {
    const minutes = parseInt(match[1], 10)
    const seconds = parseFloat(match[2])
    const text = match[3].trim()
    if (text) {
      lines.push({
        time: minutes * 60 + seconds,
        text,
      })
    }
  }

  return lines.length > 0 ? lines : null
}

export async function searchLyrics({ trackName, artistName }) {
  if (!trackName) return null

  const params = new URLSearchParams()
  params.set('track_name', trackName)
  if (artistName) params.set('artist_name', artistName)

  const url = `${BASE_URL}/search?${params}`
  console.log('[lyrics] search:', url)

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    console.warn('[lyrics] search failed:', res.status)
    return null
  }

  const data = await res.json()
  if (!Array.isArray(data) || data.length === 0) {
    console.log('[lyrics] no results')
    return null
  }

  console.log('[lyrics] found', data.length, 'results')

  // Prefer synced lyrics
  for (const item of data) {
    if (item.syncedLyrics) {
      const parsed = parseLRC(item.syncedLyrics)
      if (parsed) {
        console.log('[lyrics] using synced lyrics for:', item.trackName, '-', item.artistName)
        return parsed
      }
    }
  }

  // Fallback to plain lyrics (no timing)
  const first = data[0]
  if (first.plainLyrics) {
    console.log('[lyrics] using plain lyrics for:', first.trackName, '-', first.artistName)
    return first.plainLyrics
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text) => ({ time: null, text }))
  }

  return null
}
