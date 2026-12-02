// Figma: "Gerenciar contas - Ver perfil" (376:1254) e "Excluir usuario" (29:1094 / 378:740).
// PRD 04: dados somente leitura (D6), e-mail completo sob "mostrar" (W04-3), suspender e
// reativar com motivo (W04-4/W04-5), exclusão em duas etapas com motivo e e-mail digitado
// (W04-6, D4), sem agir sobre a própria conta nem sobre conta ADMIN (W04-7).
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Ban, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react'
import { Alert, Button, LiveRegion, Modal, PageLoader, Panel, TextAreaField, TextField } from '@/components/ui'
import { returnTo } from '@/features/content/listQuery'
import { formatDate, pronounLabel, roleLabels, userStatusLabels } from '@/features/users/labels'
import { maskEmail } from '@/features/users/maskEmail'
import { PageHeader } from '@/layouts/PageHeader'
import { paths } from '@/routes/paths'
import { apiErrorMessage, apiStatus } from '@/services/errors'
import { usersService } from '@/services/users'
import { privacyService } from '@/services/privacy'
import { useLoad } from '@/features/content/useLoad'
import { formatDateTime, purposeLabels, purposeOrder } from '@/features/privacy/labels'
import { useSession } from '@/store/session'
import type { ManagedUser } from '@/types/user'

type LoadState = { kind: 'loading' } | { kind: 'ok'; user: ManagedUser } | { kind: 'notFound' } | { kind: 'error'; message: string }

// Motivo das ações do painel: mesmas regras do backend (AdminAccountActionDto).
const REASON_MIN = 5
const REASON_MAX = 500
const REASON_HINT = 'Fica registrado na trilha do painel. Não escreva dados de saúde.'

function reasonError(reason: string) {
  const length = reason.trim().length
  if (length === 0) return 'Informe o motivo.'
  if (length < REASON_MIN) return `Descreva o motivo com pelo menos ${REASON_MIN} caracteres.`
  return undefined
}

type Dialog = 'suspend' | 'reactivate' | 'delete' | null

export default function UserDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const selfId = useSession((s) => s.user?.id)
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [showEmail, setShowEmail] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const listPath = returnTo(location.state, paths.users)

  useEffect(() => {
    let alive = true
    usersService
      .get(id)
      .then((user) => alive && setState({ kind: 'ok', user }))
      .catch((e: unknown) => {
        if (!alive) return
        setState(
          apiStatus(e) === 404 || apiStatus(e) === 400
            ? { kind: 'notFound' }
            : { kind: 'error', message: apiErrorMessage(e, 'Não foi possível carregar a conta.') },
        )
      })
    return () => {
      alive = false
    }
  }, [id])

  const backLink = (
    <Link to={listPath} className="inline-flex items-center gap-1 text-support text-primary underline">
      <ArrowLeft size={18} aria-hidden /> Voltar para a lista
    </Link>
  )

  if (state.kind !== 'ok') {
    return (
      <>
        <PageHeader title="Gerenciador de usuários" />
        <Panel>
          {state.kind === 'loading' && <PageLoader label="Carregando conta…" />}
          {state.kind === 'notFound' && <Alert tone="error">Conta não encontrada.</Alert>}
          {state.kind === 'error' && <Alert tone="error">{state.message}</Alert>}
          {state.kind !== 'loading' && backLink}
        </Panel>
      </>
    )
  }

  const { user } = state
  const isSelf = user.id === selfId
  // O backend recusa agir sobre a própria conta (403) e sobre a última conta ADMIN ativa (409);
  // o painel continua sem oferecer ações sobre contas ADMIN. Ver tasks/backend-admin-fixes.md.
  const canAct = !isSelf && user.role !== 'ADMIN'
  const suspended = user.status === 'INACTIVE'

  const onUpdated = (updated: ManagedUser, message: string) => {
    setState({ kind: 'ok', user: updated })
    setDialog(null)
    setFlash(message)
  }

  return (
    <>
      <PageHeader title="Gerenciador de usuários" description="Detalhe da conta." />
      <Panel>
        {backLink}
        <LiveRegion tone="success" message={flash} />

        <section
          aria-label="Resumo da conta"
          className="grid gap-6 rounded-card bg-surface-dark px-6 py-6 text-ink-inverse md:grid-cols-2"
        >
          <div className="flex flex-col gap-2">
            <h2 className="text-title-2 font-semibold">{user.name || 'Sem nome informado'}</h2>
            <p className="text-note opacity-80">ID: {user.id}</p>
            <div className="flex flex-wrap items-center gap-2 text-support">
              <span className="font-semibold">E-mail:</span>
              <span>{showEmail ? user.email : maskEmail(user.email)}</span>
              <button
                type="button"
                onClick={() => setShowEmail((v) => !v)}
                aria-pressed={showEmail}
                className="rounded-full border border-ink-inverse px-3 py-1 text-note hover:bg-surface-dark-alt"
              >
                {showEmail ? 'Ocultar e-mail' : 'Mostrar e-mail'}
              </button>
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-2 text-support">
            <dt className="font-semibold">Perfil:</dt>
            <dd>{roleLabels[user.role]}</dd>
            <dt className="font-semibold">Pronome de tratamento:</dt>
            <dd>{pronounLabel(user.pronoun)}</dd>
            <dt className="font-semibold">Data de cadastro:</dt>
            <dd>{formatDate(user.createdAt)}</dd>
            <dt className="font-semibold">Status:</dt>
            <dd>{userStatusLabels[user.status]}</dd>
            {suspended && (
              <>
                <dt className="font-semibold">Suspensa em:</dt>
                <dd>
                  {formatDate(user.suspendedAt)} · {user.suspendedByAdmin ? 'pelo painel' : 'pelo próprio titular'}
                </dd>
                {user.suspensionReason && (
                  <>
                    <dt className="font-semibold">Motivo:</dt>
                    <dd className="break-words">{user.suspensionReason}</dd>
                  </>
                )}
              </>
            )}
          </dl>
        </section>

        <ConsentsSection userId={user.id} />

        <p className="text-support text-ink-muted">
          O administrador não altera dados nem senha de terceiros. Para trocar a senha, oriente o uso de “Esqueci minha
          senha” no app.
        </p>

        {canAct ? (
          <div className="flex flex-wrap items-start justify-end gap-6">
            {suspended ? (
              <Button variant="outline" icon={RotateCcw} onClick={() => setDialog('reactivate')}>
                Reativar conta
              </Button>
            ) : (
              <Button variant="outline" icon={Ban} onClick={() => setDialog('suspend')}>
                Suspender conta
              </Button>
            )}
            <Button variant="danger-outline" icon={Trash2} onClick={() => setDialog('delete')}>
              Excluir conta
            </Button>
          </div>
        ) : (
          <p className="text-right text-note text-ink-muted">
            {isSelf
              ? 'Você não pode suspender nem excluir a sua própria conta pelo painel.'
              : 'Contas de administrador não podem ser suspensas nem excluídas pelo painel.'}
          </p>
        )}
      </Panel>

      {canAct && (
        <>
          <SuspendUserModal
            open={dialog === 'suspend'}
            user={user}
            onClose={() => setDialog(null)}
            onDone={(u) => onUpdated(u, 'Conta suspensa. As sessões foram encerradas.')}
          />
          <ReactivateUserModal
            open={dialog === 'reactivate'}
            user={user}
            onClose={() => setDialog(null)}
            onDone={(u) => onUpdated(u, 'Conta reativada.')}
          />
          <DeleteUserModal open={dialog === 'delete'} user={user} listPath={listPath} onClose={() => setDialog(null)} />
        </>
      )}
    </>
  )
}

// PRD 05 W05-3: estado atual e histórico, somente leitura (W05-4).
function ConsentsSection({ userId }: { userId: string }) {
  const { data, error, loading } = useLoad(`consents:${userId}`, () => privacyService.userConsents(userId))
  const byPurpose = new Map(data?.current.map((c) => [c.purpose, c]))

  return (
    <section aria-labelledby="consents-title" className="flex flex-col gap-4">
      <div>
        <h2 id="consents-title" className="text-title-3 font-medium text-ink-strong">
          Consentimentos
        </h2>
        <p className="text-note text-ink-muted">
          Somente leitura: só o titular concede ou revoga, pelo app. Sem registro, vale negado.
        </p>
      </div>
      {loading && !data && <PageLoader label="Carregando consentimentos…" />}
      {error ? <Alert tone="error">{apiErrorMessage(error, 'Não foi possível carregar os consentimentos.')}</Alert> : null}
      {data && (
        <>
          <ul className="grid gap-3 md:grid-cols-3">
            {purposeOrder.map((purpose) => {
              const state = byPurpose.get(purpose)
              return (
                <li key={purpose} className="rounded-card border border-line-soft px-4 py-3">
                  <p className="text-support font-semibold text-ink-strong">{purposeLabels[purpose].title}</p>
                  <p className={state?.granted ? 'text-support text-success' : 'text-support text-ink-muted'}>
                    {state?.granted ? 'Concedido' : 'Não concedido'}
                  </p>
                  <p className="text-note text-ink-muted">
                    {state?.updatedAt ? `Última mudança: ${formatDateTime(state.updatedAt)}` : 'Nunca respondeu'}
                  </p>
                </li>
              )
            })}
          </ul>
          {data.history.length > 0 && (
            <details className="rounded-card border border-line-soft px-4 py-3">
              <summary className="cursor-pointer text-support font-medium text-primary">
                Histórico de mudanças ({data.history.length})
              </summary>
              <ol className="mt-3 flex flex-col gap-1 text-note text-ink">
                {data.history.map((h, i) => (
                  <li key={`${h.createdAt}-${h.purpose}-${i}`}>
                    {formatDateTime(h.createdAt)} · {purposeLabels[h.purpose].title} ·{' '}
                    {h.granted ? 'concedido' : 'negado'} · termo {h.termVersion}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </section>
  )
}

function SuspendUserModal({
  open,
  user,
  onClose,
  onDone,
}: {
  open: boolean
  user: ManagedUser
  onClose: () => void
  onDone: (user: ManagedUser) => void
}) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const invalid = reasonError(reason)

  const close = () => {
    setReason('')
    setTouched(false)
    setError(null)
    onClose()
  }

  const submit = async () => {
    setTouched(true)
    if (invalid) return
    setBusy(true)
    setError(null)
    try {
      const updated = await usersService.suspend(user.id, reason.trim())
      setReason('')
      setTouched(false)
      onDone(updated)
    } catch (e) {
      setError(apiErrorMessage(e, 'Não foi possível suspender a conta.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} title="Suspender conta" icon={Ban} onClose={close}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="flex flex-col gap-6"
      >
        <p className="text-support text-ink">
          A pessoa perde o acesso na hora e as sessões abertas são encerradas. <strong>Nenhum dado é apagado.</strong>{' '}
          Só um administrador pode reativar a conta.
        </p>
        <TextAreaField
          label="Motivo da suspensão"
          name="reason"
          required
          autoFocus
          rows={3}
          maxLength={REASON_MAX}
          counter
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? invalid : undefined}
          hint={REASON_HINT}
        />
        <LiveRegion message={error} />
        <div className="flex flex-wrap justify-between gap-4">
          <Button variant="ghost" onClick={close} className="min-w-[160px]">
            Cancelar
          </Button>
          <Button type="submit" variant="danger" loading={busy} className="min-w-[160px]">
            Suspender
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ReactivateUserModal({
  open,
  user,
  onClose,
  onDone,
}: {
  open: boolean
  user: ManagedUser
  onClose: () => void
  onDone: (user: ManagedUser) => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const close = () => {
    setError(null)
    onClose()
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      onDone(await usersService.reactivate(user.id))
    } catch (e) {
      setError(apiErrorMessage(e, 'Não foi possível reativar a conta.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} title="Reativar conta" icon={RotateCcw} onClose={close}>
      <div className="flex flex-col gap-6">
        <p className="text-support text-ink">
          A pessoa volta a entrar no app com a mesma senha. Diário, tratamentos e consentimentos continuam como estavam.
        </p>
        <LiveRegion message={error} />
        <div className="flex flex-wrap justify-between gap-4">
          <Button variant="ghost" onClick={close} className="min-w-[160px]">
            Cancelar
          </Button>
          <Button onClick={() => void confirm()} loading={busy} className="min-w-[160px]">
            Reativar
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function DeleteUserModal({
  open,
  user,
  listPath,
  onClose,
}: {
  open: boolean
  user: ManagedUser
  listPath: string
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [step, setStep] = useState<1 | 2>(1)
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const matches = typed.trim().toLowerCase() === user.email.trim().toLowerCase()

  const invalidReason = reasonError(reason)

  const close = () => {
    setStep(1)
    setReason('')
    setTouched(false)
    setTyped('')
    setError(null)
    onClose()
  }

  const confirm = async () => {
    if (!matches) return
    setBusy(true)
    setError(null)
    try {
      await usersService.remove(user.id, reason.trim())
      navigate(listPath, { replace: true, state: { flash: 'Conta excluída.' } })
    } catch (e) {
      setError(apiErrorMessage(e, 'Não foi possível excluir a conta.'))
      setBusy(false)
    }
  }

  return (
    <Modal open={open} title="Excluir conta" icon={ShieldAlert} tone="danger" onClose={close}>
      {step === 1 ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTouched(true)
            if (!invalidReason) setStep(2)
          }}
          className="flex flex-col gap-6"
        >
          <p className="text-support text-ink">
            Use só a pedido do titular. A exclusão apaga a conta e <strong>todos os dados pessoais e de saúde</strong>{' '}
            (diário, tratamentos, consentimentos e conversas com o mascote). Fica apenas um registro pseudonimizado da
            exclusão. <strong>Não é possível desfazer.</strong>
          </p>
          <TextAreaField
            label="Motivo da exclusão"
            name="reason"
            required
            autoFocus
            rows={3}
            maxLength={REASON_MAX}
            counter
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched ? invalidReason : undefined}
            hint={REASON_HINT}
          />
          <div className="flex flex-wrap justify-between gap-4">
            <Button variant="ghost" onClick={close} className="min-w-[160px]">
              Cancelar
            </Button>
            <Button type="submit" variant="danger" className="min-w-[160px]">
              Continuar
            </Button>
          </div>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void confirm()
          }}
          className="flex flex-col gap-6"
        >
          <TextField
            label={`Para confirmar, digite o e-mail da conta (${maskEmail(user.email)})`}
            name="confirmEmail"
            type="email"
            autoComplete="off"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            hint="O botão “Excluir” só é liberado quando o e-mail digitado for exatamente o da conta."
            required
          />
          <LiveRegion message={error} />
          <div className="flex flex-wrap justify-between gap-4">
            <Button variant="ghost" onClick={close} className="min-w-[160px]">
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={!matches} loading={busy} className="min-w-[160px]">
              Excluir
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
