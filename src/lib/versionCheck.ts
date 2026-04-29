import { useBulkImportStore } from '@/stores/bulkImportStore'

const POLL_INTERVAL_MS = 60_000

function currentBundleHref(doc: Document): string | null {
  const script = doc.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')
  return script?.getAttribute('src') ?? null
}

async function fetchRemoteBundleHref(): Promise<string | null> {
  const res = await fetch('/index.html', { cache: 'no-store' })
  if (!res.ok) return null
  const html = await res.text()
  const match = html.match(/<script[^>]+type=["']module["'][^>]+src=["']([^"']+\/assets\/[^"']+)["']/i)
  return match?.[1] ?? null
}

function isBusy(): boolean {
  const status = useBulkImportStore.getState().status
  return status === 'importing' || status === 'parsing'
}

export function startVersionCheck() {
  if (!import.meta.env.PROD) return

  const initial = currentBundleHref(document)
  if (!initial) return

  let reloading = false
  const maybeReload = async () => {
    if (reloading || document.visibilityState !== 'visible') return
    try {
      const remote = await fetchRemoteBundleHref()
      if (remote && remote !== initial && !isBusy()) {
        reloading = true
        window.location.reload()
      }
    } catch {
      // Sem rede ou servidor offline: tenta de novo no próximo tick.
    }
  }

  setInterval(maybeReload, POLL_INTERVAL_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') maybeReload()
  })
}
