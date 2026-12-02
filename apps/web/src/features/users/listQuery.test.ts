import { describe, expect, it } from 'vitest'
import {
  USERS_PAGE_SIZE,
  emptyUserFilters,
  parseUserParams,
  toUserApiQuery,
  toUserParams,
  updateUserFilters,
} from './listQuery'

const params = (query: string) => new URLSearchParams(query)

describe('lista de contas na URL', () => {
  it('URL vazia → sem filtros, página 1', () => {
    expect(parseUserParams(params(''))).toEqual(emptyUserFilters)
  })

  it('lê status, perfil, busca e página', () => {
    expect(parseUserParams(params('status=INACTIVE&role=CAREGIVER&search=ana&page=3'))).toEqual({
      status: 'INACTIVE',
      role: 'CAREGIVER',
      search: 'ana',
      page: 3,
    })
  })

  it('valores desconhecidos viram "todos"; DELETED não é filtro do painel', () => {
    expect(parseUserParams(params('status=DELETED&role=ROOT&page=-2'))).toEqual(emptyUserFilters)
  })

  it('URL curta: sem vazios e sem page=1', () => {
    expect(toUserParams({ ...emptyUserFilters, role: 'ADMIN' }).toString()).toBe('role=ADMIN')
    expect(toUserParams(emptyUserFilters).toString()).toBe('')
  })

  it('mudar filtro volta para a página 1; mudar página mantém os filtros', () => {
    const current = { ...emptyUserFilters, role: 'PATIENT' as const, page: 4 }
    expect(updateUserFilters(current, { status: 'ACTIVE' }).page).toBe(1)
    expect(updateUserFilters(current, { page: 5 })).toMatchObject({ role: 'PATIENT', page: 5 })
  })

  it('query da API leva só o preenchido, com a busca aparada', () => {
    expect(toUserApiQuery({ ...emptyUserFilters, search: '  ana  ', page: 2 })).toEqual({
      page: 2,
      limit: USERS_PAGE_SIZE,
      search: 'ana',
    })
  })
})
