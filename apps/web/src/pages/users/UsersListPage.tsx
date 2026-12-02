// Figma: "Gerenciar contas" (28:130): header com busca, tabela escura, ações por linha.
// PRD 04 W04-1/W04-2: e-mail mascarado; sem telefone, nascimento ou foto (D5: sem "Cadastrar").
// Filtros e paginação no servidor; o estado fica na URL para voltar do detalhe na mesma consulta.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react'
import {
  Button,
  DataTable,
  IconAction,
  LiveRegion,
  PageLoader,
  Panel,
  SelectField,
  TextField,
  cn,
  type Column,
} from '@/components/ui'
import { pageCount } from '@/features/content/listQuery'
import { useLoad } from '@/features/content/useLoad'
import { formatDate, roleLabels, roleOptions, userStatusLabels, userStatusOptions } from '@/features/users/labels'
import {
  parseUserParams,
  toUserApiQuery,
  toUserParams,
  updateUserFilters,
  USERS_PAGE_SIZE,
  type UserFilters,
} from '@/features/users/listQuery'
import { maskEmail } from '@/features/users/maskEmail'
import { PageHeader } from '@/layouts/PageHeader'
import { paths } from '@/routes/paths'
import { apiErrorMessage } from '@/services/errors'
import { usersService } from '@/services/users'
import type { ManagedUser } from '@/types/user'

const SEARCH_DELAY = 300

export default function UsersListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [flash] = useState(() => (location.state as { flash?: string } | null)?.flash ?? null)

  const filters = useMemo(() => parseUserParams(params), [params])
  const apiQuery = toUserApiQuery(filters)
  const queryKey = new URLSearchParams(apiQuery as Record<string, string>).toString()
  const { data, error, loading } = useLoad(queryKey, () => usersService.list(apiQuery))

  // Busca: o campo responde na hora; a URL (e a API) só depois de uma pausa na digitação.
  const [searchInput, setSearchInput] = useState(filters.search)
  const [syncedSearch, setSyncedSearch] = useState(filters.search)
  if (syncedSearch !== filters.search) {
    setSyncedSearch(filters.search)
    setSearchInput(filters.search)
  }
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // A mensagem vinda da exclusão vale uma vez: limpa o state do histórico (mantém filtros).
  useEffect(() => {
    if (location.state) navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null })
  }, [location.state, location.pathname, location.search, navigate])

  function apply(patch: Partial<UserFilters>) {
    setParams((prev) => toUserParams(updateUserFilters(parseUserParams(prev), patch)), { replace: true })
  }

  function onSearch(value: string) {
    setSearchInput(value)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => apply({ search: value }), SEARCH_DELAY)
  }

  const total = data?.total ?? 0
  const pages = pageCount(total, USERS_PAGE_SIZE)
  const filtered = !!filters.search.trim() || !!filters.role || !!filters.status

  const columns: Column<ManagedUser>[] = [
    { key: 'name', header: 'Nome', render: (u) => u.name || '—' },
    { key: 'email', header: 'E-mail', render: (u) => maskEmail(u.email) },
    { key: 'role', header: 'Perfil', render: (u) => roleLabels[u.role] },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <span
          className={cn(
            'inline-flex rounded-full px-3 py-1 text-note font-semibold',
            u.status === 'ACTIVE' ? 'bg-success-bg text-success' : 'bg-surface text-ink-muted',
          )}
        >
          {userStatusLabels[u.status]}
        </span>
      ),
    },
    { key: 'createdAt', header: 'Cadastro', render: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'w-[120px] text-center',
      render: (u) => (
        <IconAction
          label={`Ver conta de ${u.name || maskEmail(u.email)}`}
          onClick={() => navigate(paths.user(u.id), { state: { from: `${location.pathname}${location.search}` } })}
        >
          <Eye size={22} aria-hidden />
        </IconAction>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Gerenciador de usuários"
        description="Localize contas para dar suporte. Dados de saúde não ficam acessíveis no painel."
        actions={
          <form role="search" onSubmit={(e) => e.preventDefault()} className="w-[min(392px,100%)]">
            <TextField
              label="Pesquisar usuário"
              hideLabel
              type="search"
              maxLength={150}
              placeholder="Pesquisar por nome ou e-mail exato"
              icon={Search}
              value={searchInput}
              onChange={(e) => onSearch(e.target.value)}
            />
          </form>
        }
      />

      <Panel
        title="Lista de contas cadastradas"
        actions={
          <>
            <SelectField
              label="Status"
              placeholder="Todos"
              options={userStatusOptions}
              value={filters.status}
              onChange={(e) => apply({ status: e.target.value as UserFilters['status'] })}
              className="w-[180px]"
            />
            <SelectField
              label="Perfil"
              placeholder="Todos"
              options={roleOptions}
              value={filters.role}
              onChange={(e) => apply({ role: e.target.value as UserFilters['role'] })}
              className="w-[220px]"
            />
          </>
        }
      >
        <LiveRegion tone="success" message={flash} />
        <LiveRegion message={error ? apiErrorMessage(error, 'Não foi possível carregar as contas.') : null} />

        {loading && !data ? (
          <PageLoader label="Carregando contas…" />
        ) : (
          data && (
            <>
              <DataTable
                caption="Contas cadastradas"
                columns={columns}
                rows={data.items}
                rowKey={(u) => u.id}
                empty={filtered ? 'Nenhuma conta encontrada com esses filtros.' : 'Nenhuma conta cadastrada.'}
              />

              <nav aria-label="Paginação" className="flex flex-wrap items-center justify-end gap-4">
                <p aria-live="polite" className="text-support text-ink-muted">
                  Página {filters.page} de {pages} · {total} {total === 1 ? 'conta' : 'contas'}
                </p>
                <Button
                  variant="outline"
                  icon={ChevronLeft}
                  disabled={filters.page <= 1 || loading}
                  onClick={() => apply({ page: filters.page - 1 })}
                >
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  icon={ChevronRight}
                  disabled={filters.page >= pages || loading}
                  onClick={() => apply({ page: filters.page + 1 })}
                >
                  Próxima
                </Button>
              </nav>
            </>
          )
        )}
      </Panel>
    </>
  )
}
