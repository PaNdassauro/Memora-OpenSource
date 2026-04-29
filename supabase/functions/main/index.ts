// Memora self-hosted edge-runtime entry point.
// Each request to /functions/v1/<name>/... is dispatched to the matching
// folder under supabase/functions/. Mirrors the official Supabase
// edge-runtime "main" service.

import { STATUS_CODE } from 'https://deno.land/std@0.208.0/http/status.ts'

console.log('Memora edge-runtime starting')

const FUNCTIONS_DIR = '/home/deno/functions'
const VERIFY_JWT = (Deno.env.get('VERIFY_JWT') ?? 'true').toLowerCase() === 'true'

Deno.serve(async (req: Request) => {
  const url = new URL(req.url)
  const segments = url.pathname.replace(/^\//, '').split('/').filter(Boolean)
  const name = segments[0] ?? ''

  if (!name || name === 'healthz') {
    return new Response('ok', { status: STATUS_CODE.OK })
  }

  // Optional JWT verification (mirrors Supabase platform default).
  if (VERIFY_JWT) {
    const auth = req.headers.get('Authorization') ?? ''
    if (!auth.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'missing authorization header' }), {
        status: STATUS_CODE.Unauthorized,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  const servicePath = `${FUNCTIONS_DIR}/${name}`
  try {
    // @ts-expect-error EdgeRuntime is provided by supabase/edge-runtime
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath,
      memoryLimitMb: 256,
      workerTimeoutMs: 60_000,
      noModuleCache: false,
      envVars: Object.entries(Deno.env.toObject()),
    })
    return await worker.fetch(req)
  } catch (err) {
    console.error(`[edge] dispatch ${name} failed:`, err)
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'unknown' }),
      { status: STATUS_CODE.InternalServerError, headers: { 'Content-Type': 'application/json' } },
    )
  }
})
