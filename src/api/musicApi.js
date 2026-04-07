const DEFAULT_MUSIC_API_URL = 'https://elysia-telegram-cloude-storage.vercel.app'

function getMusicApiBaseUrl() {
  const baseUrl = import.meta.env.VITE_MUSIC_API_URL || DEFAULT_MUSIC_API_URL
  return String(baseUrl).replace(/\/+$/, '')
}

function normalizeMusicFile(file, index) {
  const id = file?.id != null ? String(file.id) : String(index)
  const title = file?.file_name ? String(file.file_name) : 'Untitled'
  const url = file?.download_url ? String(file.download_url) : null

  return {
    id,
    title,
    url,
    mimeType: file?.mime_type ? String(file.mime_type) : null,
    fileSize: file?.file_size != null ? Number(file.file_size) : null,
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
