import { Session } from 'electron'

// Gmail's Atom feed returns the inbox unread count using the session's
// cookies — no OAuth, no Gmail API.
const FEED_URL = 'https://mail.google.com/mail/feed/atom'

// One unread message from the feed, enough to build a notification: the
// feed also carries subject, sender, and a link that opens the conversation.
export interface FeedMessage {
  id: string
  subject: string
  from: string
  link: string | null
}

export type FeedResult =
  | { ok: true; count: number; email: string | null; messages: FeedMessage[] }
  | { ok: false; reason: 'auth' | 'network' }

// The feed is XML but with a fixed, flat shape; entity-decode the few
// escapes Gmail emits instead of pulling in an XML parser.
function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseMessages(body: string): FeedMessage[] {
  const messages: FeedMessage[] = []
  for (const [, entry] of body.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const id = entry.match(/<id>([\s\S]*?)<\/id>/)?.[1]
    if (!id) continue
    const subject = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ''
    const from = entry.match(/<name>([\s\S]*?)<\/name>/)?.[1] ?? ''
    const link = entry.match(/<link[^>]*href="([^"]*)"/)?.[1]
    messages.push({
      id: decodeEntities(id),
      subject: decodeEntities(subject),
      from: decodeEntities(from),
      link: link ? decodeEntities(link) : null,
    })
  }
  return messages
}

export async function fetchUnread(ses: Session): Promise<FeedResult> {
  try {
    const res = await ses.fetch(FEED_URL, { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return { ok: false, reason: res.status === 401 ? 'auth' : 'network' }
    const body = await res.text()
    const count = body.match(/<fullcount>(\d+)<\/fullcount>/)
    // Without a session, Gmail redirects to the login page (HTML without <fullcount>)
    if (!count) return { ok: false, reason: 'auth' }
    const email = body.match(/Inbox for (\S+?)<\//)
    return {
      ok: true,
      count: parseInt(count[1], 10),
      email: email ? email[1] : null,
      messages: parseMessages(body),
    }
  } catch {
    return { ok: false, reason: 'network' }
  }
}
