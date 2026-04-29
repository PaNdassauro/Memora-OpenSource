// Supabase Edge Function — retries assignment for orphan faces.
// Wraps the reassign_orphan_faces RPC so it can be invoked by pg_cron or
// Supabase cron without direct DB access.
//
// Deploy: supabase functions deploy reassign-orphan-faces
// Secrets used: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceKey) {
      return json({ success: false, error: 'missing env' }, 500)
    }

    const admin = createClient(supabaseUrl, serviceKey)
    const { data, error } = await admin.rpc('reassign_orphan_faces', {
      p_max_distance: 0.5,
      p_min_faces: 3,
      p_limit: 1000,
    })

    if (error) throw error

    console.log(`reassign-orphan-faces: assigned=${data}`)
    return json({ success: true, assigned: Number(data ?? 0) })
  } catch (err) {
    console.error('reassign-orphan-faces error:', err)
    return json(
      { success: false, error: err instanceof Error ? err.message : 'unknown error' },
      500,
    )
  }
})
