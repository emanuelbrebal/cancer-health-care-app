// PRD 05: visão de conformidade sem identificar pessoas. Cards no estilo do Dashboard (1:7207),
// tabela no estilo de "Gerenciar contas" (28:160). Somente leitura (W05-4).
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react'
import { Alert, Button, Card, DataTable, PageLoader, Panel, cn, type Column } from '@/components/ui'
import { pageCount } from '@/features/content/listQuery'
import { useLoad } from '@/features/content/useLoad'
import {
  formatCount,
  formatDateTime,
  formatPercent,
  formatPlainDate,
  purposeLabels,
  purposeOrder,
  shortRef,
} from '@/features/privacy/labels'
import type { DeletionLog, PrivacySummary } from '@/features/privacy/types'
import { roleLabels } from '@/features/users/labels'
import { PageHeader } from '@/layouts/PageHeader'
import { apiErrorMessage } from '@/services/errors'
import { privacyService } from '@/services/privacy'
import type { UserRole } from '@/types/user'

const DELETIONS_PAGE_SIZE = 20

export default function PrivacyPage() {
  const summary = useLoad('summary', () => privacyService.summary())

  return (
    <>
      <PageHeader
        title="Privacidade e consentimentos"
        description="Agregados de consentimento e registro de exclusões. Grupos com menos de 5 pessoas aparecem como “< 5”."
      />
      <Panel title="Consentimentos por finalidade">
        {summary.loading && !summary.data && <PageLoader label="Carregando consentimentos…" />}
        {summary.error ? (
          <Alert tone="error">{apiErrorMessage(summary.error, 'Não foi possível carregar os consentimentos.')}</Alert>
        ) : null}
        {summary.data && <SummaryView summary={summary.data} />}
        <DeletionsSection />
      </Panel>
    </>
  )
}

function SummaryView({ summary }: { summary: PrivacySummary }) {
  const byPurpose = new Map(summary.purposes.map((p) => [p.purpose, p]))
  const hidden = summary.purposes.some((p) => p.granted === null || p.notGranted === null)

  return (
    <>
      <p className="text-support text-ink">
        <ShieldCheck size={20} aria-hidden className="mr-2 inline align-text-bottom text-primary" />
        Termo vigente: <strong>versão {summary.termVersion}</strong>, em vigor desde{' '}
        <strong>{formatPlainDate(summary.termEffectiveDate)}</strong> · Contas do app (pacientes e cuidadores):{' '}
        <strong>{formatCount(summary.population)}</strong>
      </p>

      <ul className="grid gap-6 md:grid-cols-3">
        {purposeOrder.map((purpose) => {
          const item = byPurpose.get(purpose)
          if (!item) return null
          return (
            <li key={purpose}>
              <Card className="flex h-full flex-col gap-3">
                <div>
                  <h3 className="text-body-sm font-semibold text-ink-strong">{purposeLabels[purpose].title}</h3>
                  <p className="text-note text-ink-muted">Libera: {purposeLabels[purpose].unlocks}</p>
                </div>
                <p className="text-title-2 font-semibold text-primary">{formatPercent(item.grantedPercent)}</p>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-note text-ink">
                  <dt>Concedido (versão vigente)</dt>
                  <dd className="text-right font-semibold">{formatCount(item.granted)}</dd>
                  <dt>Negado ou nunca respondeu</dt>
                  <dd className="text-right font-semibold">{formatCount(item.notGranted)}</dd>
                  <dt>Aceite em versão antiga</dt>
                  <dd className="text-right font-semibold">{formatCount(item.outdated)}</dd>
                </dl>
              </Card>
            </li>
          )
        })}
      </ul>

      {hidden && (
        <p className="text-note text-ink-muted">
          “oculto”: o número ficaria deduzível a partir de um grupo menor que 5, então também não é mostrado.
        </p>
      )}

      <section aria-labelledby="by-version" className="flex flex-col gap-3">
        <h3 id="by-version" className="text-body font-medium text-ink-strong">
          Aceites ativos por versão do termo
        </h3>
        {summary.byVersion.length === 0 ? (
          <p className="text-support text-ink-muted">Nenhum aceite registrado ainda.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {summary.byVersion.map((v) => (
              <li
                key={v.termVersion}
                className={cn(
                  'rounded-full border px-4 py-2 text-support',
                  v.current ? 'border-primary text-primary' : 'border-line-soft text-ink',
                )}
              >
                Versão {v.termVersion}
                {v.current ? ' (vigente)' : ' (anterior: não vale até novo aceite)'}:{' '}
                <strong>{formatCount(v.activeGrants)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function DeletionsSection() {
  const [params, setParams] = useSearchParams()
  const page = useMemo(() => {
    const n = Number(params.get('page'))
    return Number.isInteger(n) && n > 1 ? n : 1
  }, [params])
  const { data, error, loading } = useLoad(`deletions:${page}`, () =>
    privacyService.deletions(page, DELETIONS_PAGE_SIZE),
  )
  const pages = pageCount(data?.total ?? 0, DELETIONS_PAGE_SIZE)
  const goTo = (next: number) => setParams(next > 1 ? { page: String(next) } : {}, { replace: true })

  const columns: Column<DeletionLog>[] = [
    { key: 'deletedAt', header: 'Data', render: (d) => formatDateTime(d.deletedAt) },
    { key: 'role', header: 'Perfil', render: (d) => roleLabels[d.role as UserRole] ?? d.role },
    { key: 'reason', header: 'Motivo', render: (d) => d.reason || '—', className: 'max-w-[420px] break-words' },
    {
      key: 'userRef',
      header: 'Identificador pseudonimizado',
      render: (d) => (
        <code title={d.userRef} className="text-note">
          {shortRef(d.userRef)}
        </code>
      ),
    },
  ]

  return (
    <section aria-labelledby="deletions-title" className="mt-4 flex flex-col gap-4 border-t border-line pt-8">
      <h2 id="deletions-title" className="text-page-title font-medium text-ink-strong">
        Registro de exclusões
      </h2>
      <p className="text-support text-ink-muted">
        Sem e-mail nem nome. O identificador é um código gerado com uma chave que só o servidor tem; o painel não
        consegue voltar à pessoa.
      </p>
      {error ? <Alert tone="error">{apiErrorMessage(error, 'Não foi possível carregar as exclusões.')}</Alert> : null}
      {loading && !data ? (
        <PageLoader label="Carregando exclusões…" />
      ) : (
        data && (
          <>
            <DataTable
              caption="Exclusões de conta"
              columns={columns}
              rows={data.items}
              rowKey={(d) => d.id}
              empty="Nenhuma conta excluída até agora."
            />
            <nav aria-label="Paginação das exclusões" className="flex flex-wrap items-center justify-end gap-4">
              <p aria-live="polite" className="text-support text-ink-muted">
                Página {page} de {pages} · {data.total} {data.total === 1 ? 'exclusão' : 'exclusões'}
              </p>
              <Button variant="outline" icon={ChevronLeft} disabled={page <= 1 || loading} onClick={() => goTo(page - 1)}>
                Anterior
              </Button>
              <Button
                variant="outline"
                icon={ChevronRight}
                disabled={page >= pages || loading}
                onClick={() => goTo(page + 1)}
              >
                Próxima
              </Button>
            </nav>
          </>
        )
      )}
    </section>
  )
}
