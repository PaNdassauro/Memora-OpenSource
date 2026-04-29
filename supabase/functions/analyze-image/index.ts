// Supabase Edge Function for AI image analysis using OpenAI GPT-4o Vision
// Deploy: supabase functions deploy analyze-image
// Set secret: supabase secrets set OPENAI_API_KEY=sk-your-key-here

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface AnalyzeRequest {
  assetId: string
  thumbnailUrl: string
  model?: 'gpt-4o' | 'gpt-4o-mini'
}

interface SceneAnalysis {
  scene_type?: string
  setting?: string
  location_type?: string
  mood?: string
  occasion?: string
}

interface Subject {
  type?: string
  description?: string
  action?: string
  expression?: string
}

interface AIAnalysisResult {
  description: string
  scene_analysis?: SceneAnalysis
  subjects?: Subject[]
  objects?: string[]
  colors?: string[]
  detected_text?: string[]
  tags: string[]
}

const SYSTEM_PROMPT = `Você é um analisador de fotos. Analise a imagem e retorne JSON com descrição detalhada e tags para busca.

FORMATO (JSON apenas, sem markdown):
{
  "description": "2-3 parágrafos em português descrevendo: 1) Cena geral e contexto 2) Pessoas: aparência, roupas, expressões, ações 3) Ambiente: objetos, cores, iluminação, ocasião provável",

  "scene_analysis": {
    "scene_type": "retrato/paisagem/evento/comida/selfie/grupo/animal/objeto/natureza/urbano",
    "setting": "interior/exterior",
    "location_type": "casa/restaurante/praia/cidade/parque/trabalho/etc",
    "mood": "alegre/calmo/romântico/festivo/formal/casual",
    "occasion": "aniversário/casamento/viagem/férias/trabalho/refeição/passeio/dia-comum"
  },

  "subjects": [{"type": "pessoa/animal/objeto", "description": "aparência e roupas", "action": "o que faz", "expression": "emoção"}],

  "objects": ["lista de objetos visíveis com cores"],

  "colors": ["cores dominantes"],

  "detected_text": ["texto visível"],

  "tags": ["20-30 tags específicas: objetos, cores, ações, emoções, local, ocasião, roupas, marcas visíveis"]
}

REGRAS:
- Descrição: 150-250 palavras, detalhada mas concisa
- Tags: 20-30, específicas (camiseta-azul não "roupa"), inclua marcas visíveis
- Tudo em português brasileiro
- JSON válido apenas`

async function analyzeImageWithOpenAI(imageUrl: string, model: 'gpt-4o' | 'gpt-4o-mini' = 'gpt-4o'): Promise<AIAnalysisResult> {
  const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
  if (!openaiApiKey) {
    throw new Error('OPENAI_API_KEY not configured')
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${openaiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: SYSTEM_PROMPT,
        },
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: imageUrl,
                detail: 'auto', // Auto selects best detail for cost/quality balance
              },
            },
          ],
        },
      ],
      max_tokens: 1000, // Limited to keep cost under $0.01 per image
      temperature: 0.3, // Balanced for detailed but consistent output
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`OpenAI API error: ${response.status} - ${error}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content

  if (!content) {
    throw new Error('No content in OpenAI response')
  }

  // Parse JSON response
  try {
    // Handle potential markdown code blocks
    const jsonStr = content.replace(/```json\n?|\n?```/g, '').trim()
    const result = JSON.parse(jsonStr)

    // Validate structure
    if (!result.description || !Array.isArray(result.tags)) {
      throw new Error('Invalid response structure')
    }

    // Ensure tags are lowercase strings and deduplicated
    let allTags: string[] = result.tags
      .filter((t: unknown): t is string => typeof t === 'string')
      .map((t: string) => t.toLowerCase().trim())
      .filter((t: string) => t.length > 0 && t.length < 50)

    // Extract additional tags from scene_analysis
    if (result.scene_analysis) {
      const sa = result.scene_analysis as SceneAnalysis
      const sceneTagsRaw = [sa.scene_type, sa.setting, sa.location_type, sa.mood, sa.occasion]
      const sceneTags = sceneTagsRaw
        .filter((t): t is string => typeof t === 'string' && t !== 'etc' && t.length > 2)
        .map(t => t.toLowerCase())
      allTags = [...allTags, ...sceneTags]
    }

    // Extract tags from colors
    if (result.colors && Array.isArray(result.colors)) {
      const colorTags = result.colors
        .filter((c): c is string => typeof c === 'string')
        .map(c => c.toLowerCase())
      allTags = [...allTags, ...colorTags]
    }

    // Extract tags from objects
    if (result.objects && Array.isArray(result.objects)) {
      const objTags = result.objects
        .filter((o): o is string => typeof o === 'string')
        .map(o => o.toLowerCase())
      allTags = [...allTags, ...objTags]
    }

    // Extract tags from subjects
    if (result.subjects && Array.isArray(result.subjects)) {
      for (const subj of result.subjects) {
        if (subj.type) allTags.push(subj.type.toLowerCase())
        if (subj.action) allTags.push(subj.action.toLowerCase())
        if (subj.expression) allTags.push(subj.expression.toLowerCase())
      }
    }

    // Extract tags from detected_text
    if (result.detected_text && Array.isArray(result.detected_text)) {
      const textTags = result.detected_text
        .filter((t): t is string => typeof t === 'string' && t.length < 30)
        .map(t => t.toLowerCase().trim())
      allTags = [...allTags, ...textTags]
    }

    // Deduplicate, clean and limit
    result.tags = [...new Set(
      allTags
        .map(t => t.replace(/\s+/g, ' ').trim().replace(/[^a-záàâãéèêíìîóòôõúùûç0-9 ]/gi, ''))
        .filter(t => t.length > 1 && t.length < 50)
    )].slice(0, 40) // Max 40 tags

    return result as AIAnalysisResult
  } catch (parseError) {
    console.error('Failed to parse OpenAI response:', content)
    throw new Error('Failed to parse AI response as JSON')
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Parse request body
    const { assetId, thumbnailUrl, model } = (await req.json()) as AnalyzeRequest

    if (!assetId || !thumbnailUrl) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing assetId or thumbnailUrl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log(`Analyzing asset ${assetId}...`)

    // Call OpenAI Vision API
    const selectedModel = model || 'gpt-4o'
    console.log(`Using model: ${selectedModel}`)

    const analysis = await analyzeImageWithOpenAI(thumbnailUrl, selectedModel)

    console.log(`Analysis complete: ${analysis.tags.length} tags generated`)

    // Fetch existing tags to merge (AI tags should supplement, not replace)
    const { data: asset, error: fetchError } = await supabase
      .from('assets')
      .select('tags')
      .eq('id', assetId)
      .single()

    if (fetchError) {
      throw fetchError
    }

    // Merge existing tags with AI-generated tags (deduplicate)
    const existingTags: string[] = asset?.tags || []
    const allTags = [...new Set([...existingTags, ...analysis.tags])]

    // Update asset with AI results
    const { error: updateError } = await supabase
      .from('assets')
      .update({
        tags: allTags,
        ai_description: analysis.description,
        ai_processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', assetId)

    if (updateError) {
      throw updateError
    }

    return new Response(
      JSON.stringify({
        success: true,
        assetId,
        description: analysis.description,
        tags: analysis.tags,
        totalTags: allTags.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('Analysis error:', error)

    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
