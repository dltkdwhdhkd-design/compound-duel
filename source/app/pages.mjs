// GitHub Pages handles the client only. No browser cookies, API keys or student
// identities are passed along when checking whether the room service is live.
export const pagesOrigin = 'https://dltkdwhdhkd-design.github.io'
export const gameOrigin = 'https://compound-duel.kittien.chatgpt.site'
export const roomEndpoint = gameOrigin + '/api/rooms'

export function projectKey(pathname) {
  return 'compound-duel:' + pathname.replace(/\/index\.html$/i, '/')
}
export function fallbackURL(mode, roomCode) {
  const url = new URL('/', gameOrigin)
  if (mode === 'join' && /^\d{6}$/.test(roomCode ?? '')) {
    url.searchParams.set('room', roomCode)
  } else {
    url.searchParams.set('mode', mode === 'join' ? 'join' : 'create')
  }
  return url.href
}

async function post(payload, timeout, request) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await request(roomEndpoint, {
      method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload), signal: controller.signal,
      referrerPolicy: 'no-referrer', redirect: 'error'
    })
    const data = await response.json()
    return {response, data}
  } finally {
    clearTimeout(timer)
  }
}

// Only this non-mutating check may fall back automatically. Never replay a
// room creation, a join or a card action if the response gets lost.
export async function canPlayHere(origin, request=fetch) {
  if (origin !== pagesOrigin) return false
  try {
    const {response, data} = await post({op:'ping'}, 4500, request)
    return response.ok && data?.ok === true
  } catch {
    return false
  }
}
export function requestRoom(payload, request=fetch) {
  return post(payload, 12000, request)
}
