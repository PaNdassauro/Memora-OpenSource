import { Header } from '@/components/layout/Header'
import { TemplatesSection } from '@/components/settings/TemplatesSection'
import { t } from '@/lib/i18n'

export function TemplatesPage() {
  return (
    <div className="flex flex-col h-full">
      <Header title={t.sheetTemplates.title} showSearch={false} showFilters={false} />

      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-8">
        <div className="mx-auto max-w-2xl">
          <TemplatesSection />
        </div>
      </div>
    </div>
  )
}
