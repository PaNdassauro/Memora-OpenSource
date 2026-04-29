// Supabase Edge Function — automatically delete trashed assets after 30 days.
// Deploy: supabase functions deploy cleanup-trash
// Schedule with pg_cron, an external cron job, or any scheduler.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface Asset {
  id: string
  file_path: string
  thumbnail_path: string | null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    }

    const supabase = createClient(supabaseUrl, serviceKey)

    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)

    const { data: assets, error: fetchError } = await supabase
      .from('assets')
      .select('id, file_path, thumbnail_path')
      .eq('is_trashed', true)
      .lt('trashed_at', cutoff.toISOString())

    if (fetchError) throw fetchError

    if (!assets || assets.length === 0) {
      return new Response(
        JSON.stringify({ success: true, deleted: 0, message: 'No expired trash items found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const filePaths = assets.map((a: Asset) => a.file_path).filter(Boolean)
    const thumbPaths = assets
      .map((a: Asset) => a.thumbnail_path)
      .filter((p): p is string => p !== null)

    if (filePaths.length > 0) {
      const { error } = await supabase.storage.from('assets').remove(filePaths)
      if (error) console.error('[cleanup-trash] remove assets failed:', error.message)
    }
    if (thumbPaths.length > 0) {
      const { error } = await supabase.storage.from('thumbnails').remove(thumbPaths)
      if (error) console.error('[cleanup-trash] remove thumbnails failed:', error.message)
    }

    const assetIds = assets.map((a: Asset) => a.id)
    const { error: deleteError } = await supabase.from('assets').delete().in('id', assetIds)
    if (deleteError) throw deleteError

    console.log(`Cleanup-trash: deleted ${assets.length} expired items`)

    return new Response(
      JSON.stringify({
        success: true,
        deleted: assets.length,
        message: `Deleted ${assets.length} expired trash items`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (error) {
    console.error('Cleanup error:', error)
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
