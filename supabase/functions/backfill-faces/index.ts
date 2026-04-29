// Supabase Edge Function — iterates assets without faces and kicks off detect-faces.
// Designed to be called repeatedly (from admin UI or pg_cron) until remaining=0.
//
// Deploy: supabase functions deploy backfill-faces
// Auth: caller must be signed in with profiles.is_admin = true.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const DEFAULT_BATCH = 20
const CONCURRENCY = 2

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function processInChunks<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map(fn))
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return json({ success: false, error: 'missing env' }, 500)
    }

    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userErr } = await userClient.auth.getUser()
    if (userErr || !userData?.user?.id) {
      return json({ success: false, error: 'unauthorized' }, 401)
    }

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: profile, error: profileErr } = await adminClient
      .from('profiles')
      .select('is_admin')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (profileErr || !profile?.is_admin) {
      return json({ success: false, error: 'forbidden' }, 403)
    }

    const { batch, albumId } = ((await req.json().catch(() => ({}))) as {
      batch?: number
      albumId?: string
    }) ?? {}
    const limit = Math.max(1, Math.min(100, batch ?? DEFAULT_BATCH))

    const admin = adminClient

    const pendingCall = albumId
      ? admin.rpc('pending_face_assets_in_album', { p_album_id: albumId, p_limit: limit })
      : admin.rpc('pending_face_assets', { p_limit: limit })
    const { data: pending, error: pendingErr } = await pendingCall
    if (pendingErr) throw pendingErr

    const ids = ((pending ?? []) as Array<{ id: string }>).map((r) => r.id)

    // Forward the caller's JWT when invoking detect-faces — Edge Functions
    // verify_jwt requires a user token, not the service role key.
    await processInChunks(ids, CONCURRENCY, async (assetId) => {
      const res = await fetch(`${supabaseUrl}/functions/v1/detect-faces`, {
        method: 'POST',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ assetId }),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        console.warn(`detect-faces for ${assetId} failed: ${res.status} ${body}`)
      }
    })

    const remainingCall = albumId
      ? admin.rpc('pending_face_assets_in_album_count', { p_album_id: albumId })
      : admin.rpc('pending_face_assets_count')
    const { data: remainingData, error: remainingErr } = await remainingCall
    if (remainingErr) throw remainingErr

    return json({
      success: true,
      processed: ids.length,
      remaining: Number(remainingData ?? 0),
    })
  } catch (err) {
    console.error('backfill-faces error:', err)
    return json(
      { success: false, error: err instanceof Error ? err.message : 'unknown error' },
      500,
    )
  }
})
