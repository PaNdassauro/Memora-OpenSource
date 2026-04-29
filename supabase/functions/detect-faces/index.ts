// Supabase Edge Function — face detection + recognition orchestrator.
// Flow: receives { assetId }, fetches asset.file_path, builds public B2 URL,
// calls ml-service POST /analyze, persists asset_faces + face_embeddings,
// and runs the assign_face_to_person RPC for each new face.
//
// Deploy:
//   supabase functions deploy detect-faces
// Required secrets:
//   ML_SERVICE_URL         URL of the ml-service container reachable from
//                          this Edge Function (e.g. http://ml-service:8000
//                          inside docker-compose, or https://ml.example.com).
//   ML_SERVICE_TOKEN       bearer token shared with ml-service.
// Optional:
//   ML_INTERNAL_SUPABASE_URL  rewrite the Supabase URL the ml-service uses
//                             to fetch images (e.g. http://kong:8000) when
//                             SUPABASE_URL points at the public hostname.
// Already present: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface DetectRequest {
  assetId: string
  minScore?: number
}

interface MLFace {
  bbox: [number, number, number, number]
  score: number
  embedding: number[]
}

interface MLResponse {
  asset_id: string
  faces: MLFace[]
}

const MAX_DISTANCE = 0.5
const MIN_FACES = 3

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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const mlServiceUrl = Deno.env.get('ML_SERVICE_URL')
    const mlServiceToken = Deno.env.get('ML_SERVICE_TOKEN')
    if (!supabaseUrl || !supabaseServiceKey || !mlServiceUrl || !mlServiceToken) {
      return json({ success: false, error: 'missing environment variables' }, 500)
    }
    // When the public SUPABASE_URL is not reachable from inside the
    // container network, fall back to ML_INTERNAL_SUPABASE_URL.
    const internalSupabaseUrl = Deno.env.get('ML_INTERNAL_SUPABASE_URL') ?? supabaseUrl

    const { assetId, minScore } = (await req.json()) as DetectRequest
    if (!assetId) return json({ success: false, error: 'missing assetId' }, 400)

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const { data: asset, error: assetErr } = await supabase
      .from('assets')
      .select('id, file_path, thumbnail_path, mime_type')
      .eq('id', assetId)
      .single()

    if (assetErr) throw assetErr
    if (!asset) return json({ success: false, error: 'asset not found' }, 404)
    if (!asset.mime_type?.startsWith('image/')) {
      return json({ success: true, assetId, skipped: 'non-image' })
    }

    // Skip if already processed (idempotent for backfill)
    const { count: existingCount } = await supabase
      .from('asset_faces')
      .select('*', { count: 'exact', head: true })
      .eq('asset_id', assetId)

    if ((existingCount ?? 0) > 0) {
      return json({ success: true, assetId, skipped: 'already-processed', faces: existingCount })
    }

    // Generate a short-lived signed URL so ml-service can fetch the image
    // without needing direct database / service-role credentials.
    const { data: signed, error: signErr } = await supabase.storage
      .from('assets')
      .createSignedUrl(asset.file_path, 60 * 10) // 10 minutes
    if (signErr || !signed?.signedUrl) {
      return json(
        { success: false, error: `failed to sign url: ${signErr?.message ?? 'unknown'}` },
        500,
      )
    }
    // Rewrite the host so the URL resolves inside the container network.
    let imageUrl = signed.signedUrl
    if (internalSupabaseUrl !== supabaseUrl) {
      imageUrl = imageUrl.replace(supabaseUrl, internalSupabaseUrl)
    }

    // Call ml-service
    const mlRes = await fetch(`${mlServiceUrl}/analyze`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${mlServiceToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        asset_id: assetId,
        image_url: imageUrl,
        min_score: minScore ?? 0.7,
      }),
    })

    if (!mlRes.ok) {
      const body = await mlRes.text()
      return json({ success: false, error: `ml-service ${mlRes.status}: ${body}` }, 502)
    }

    const ml = (await mlRes.json()) as MLResponse
    const faces = ml.faces ?? []

    if (faces.length === 0) {
      return json({ success: true, assetId, faces: 0 })
    }

    // Insert asset_faces (get generated ids back)
    const faceRows = faces.map((f) => ({
      asset_id: assetId,
      bbox_x: f.bbox[0],
      bbox_y: f.bbox[1],
      bbox_w: f.bbox[2],
      bbox_h: f.bbox[3],
      score: f.score,
      source_type: 'ml',
    }))

    const { data: inserted, error: insertErr } = await supabase
      .from('asset_faces')
      .insert(faceRows)
      .select('id')

    if (insertErr) throw insertErr

    // Insert matching embeddings (one row per face_id)
    const embeddingRows = inserted!.map((row, idx) => ({
      face_id: row.id,
      embedding: `[${faces[idx].embedding.join(',')}]`,
    }))

    const { error: embErr } = await supabase.from('face_embeddings').insert(embeddingRows)
    if (embErr) throw embErr

    // Cluster each new face via RPC
    const assigned: Array<{ faceId: string; personId: string | null }> = []
    for (const row of inserted!) {
      const { data: personId, error: rpcErr } = await supabase.rpc('assign_face_to_person', {
        p_face_id: row.id,
        p_max_distance: MAX_DISTANCE,
        p_min_faces: MIN_FACES,
      })
      if (rpcErr) {
        console.error(`assign_face_to_person failed for face ${row.id}:`, rpcErr)
        assigned.push({ faceId: row.id, personId: null })
        continue
      }
      assigned.push({ faceId: row.id, personId: (personId as string | null) ?? null })
    }

    return json({ success: true, assetId, faces: faces.length, assigned })
  } catch (err) {
    console.error('detect-faces error:', err)
    return json(
      { success: false, error: err instanceof Error ? err.message : 'unknown error' },
      500,
    )
  }
})
