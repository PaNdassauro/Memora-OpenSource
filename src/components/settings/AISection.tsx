import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Sparkles } from 'lucide-react'
import { t } from '@/lib/i18n'

// Kept in sync with supabase/functions/analyze-image/index.ts SYSTEM_PROMPT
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

export function AISection() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4" />
          {t.settings.ai.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t.settings.ai.description}
        </p>

        <div className="flex flex-wrap gap-2">
          <Badge>{t.settings.ai.model}: GPT-4o (individual) / GPT-4o-mini (bulk)</Badge>
          <Badge variant="secondary">{t.settings.ai.temperature}: 0.3</Badge>
          <Badge variant="secondary">{t.settings.ai.maxTokens}: 1000</Badge>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">{t.settings.ai.systemPrompt}</p>
          <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-4 text-xs leading-relaxed whitespace-pre-wrap">
            {SYSTEM_PROMPT}
          </pre>
          <p className="mt-2 text-xs text-muted-foreground">
            {t.settings.ai.promptSyncNote}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
