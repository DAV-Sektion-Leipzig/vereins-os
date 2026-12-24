// Hochladen nach Cloudflare R2 über die S3-kompatible Schnittstelle (nachtrag-abzuege.md Abschnitt 7).
// Der Bucket liegt im Rechtsraum EU, deshalb der Endpunkt <Account-ID>.eu.r2.cloudflarestorage.com (Q-BK1, Product Owner
// 24.12.2026). Die Signatur (AWS Signature V4) kommt von außen: deps.ts nimmt dafür aws4fetch, die Tests eine Attrappe.
// Diese Datei bleibt ohne npm-Paket, damit die Tests ohne node_modules laufen.
import type { PutResult, Signer, Storage, StorageKey, StorageTarget } from './types.ts'

const TIMEOUT_MS = 30_000
const ATTEMPTS = 3

export const r2Url = (target: StorageTarget, path: string) =>
  `https://${target.account_id}.eu.r2.cloudflarestorage.com/${target.bucket}/${path.split('/').map(encodeURIComponent).join('/')}`

/** „<Access Key ID>:<Secret Access Key>“ aus Vault; null, wenn der Eintrag fehlt oder anders aufgebaut ist. */
export function parseStorageKey(value: string | null): StorageKey | null {
  const match = /^([A-Za-z0-9]{16,64}):([A-Za-z0-9]{32,128})$/.exec(value ?? '')
  return match ? { accessKeyId: match[1], secretAccessKey: match[2] } : null
}

/** Meldung kürzen und Zugangsdaten entfernen, bevor sie gespeichert wird (spec.md SC Abschnitt 8). */
export function sanitizeStorage(message: string, key: StorageKey): string {
  const cleaned = [key.secretAccessKey, key.accessKeyId].reduce((text, secret) => text.split(secret).join('***'), message)
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, 300)
}

async function sha256Hex(body: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', body as BufferSource)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Fehlercode aus der XML-Antwort von R2 (z. B. AccessDenied, NoSuchBucket); nie der ganze Text der Antwort. */
async function errorCode(res: Response): Promise<string> {
  try {
    const code = /<Code>([A-Za-z0-9]{1,60})<\/Code>/.exec((await res.text()).slice(0, 2000))
    return code ? ` ${code[1]}` : ''
  } catch {
    return ''
  }
}

export function makeR2(fetchFn: typeof fetch, sign: Signer, target: StorageTarget, key: StorageKey, retryDelayMs = 500): Storage {
  async function once(path: string, body: Uint8Array, contentType: string): Promise<PutResult & { retry?: boolean }> {
    let res: Response
    try {
      // Prüfsumme des Inhalts geht in die Signatur: R2 lehnt eine unterwegs veränderte Datei ab.
      const request = await sign(r2Url(target, path), {
        method: 'PUT',
        headers: { 'content-type': contentType, 'x-amz-content-sha256': await sha256Hex(body) },
        body,
      })
      res = await fetchFn(request, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (error) {
      const timeout = error instanceof DOMException && error.name === 'TimeoutError'
      return { ok: false, retry: true, message: timeout ? 'Zeitüberschreitung' : 'Speicher nicht erreichbar' }
    }
    if (res.ok) {
      await res.body?.cancel()
      return { ok: true }
    }
    const message = sanitizeStorage(`HTTP ${res.status}${await errorCode(res)}`, key)
    return { ok: false, retry: res.status === 429 || res.status >= 500, message }
  }

  return {
    async put(path, body, contentType) {
      let result = await once(path, body, contentType)
      for (let attempt = 2; attempt <= ATTEMPTS && !result.ok && result.retry; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt - 1)))
        result = await once(path, body, contentType)
      }
      return result.ok ? { ok: true } : { ok: false, message: result.message }
    },
  }
}
