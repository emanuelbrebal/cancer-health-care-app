import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { PageLoader } from '@/components/ui'
import { AdminLayout } from '@/layouts/AdminLayout'
import LoginPage from '@/pages/auth/LoginPage'
import { paths } from './paths'
import { RequireAdmin } from './RequireAdmin'

// Login carrega junto (é a primeira tela); o resto vem sob demanda, um arquivo por página.
const ChangePasswordPage = lazy(() => import('@/pages/account/ChangePasswordPage'))
const ContentListPage = lazy(() => import('@/pages/content/ContentListPage'))
const GenresPage = lazy(() => import('@/pages/content/GenresPage'))
const LeisureFormPage = lazy(() => import('@/pages/content/LeisureFormPage'))
const MediaEditPage = lazy(() => import('@/pages/content/MediaEditPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const HomePage = lazy(() => import('@/pages/home/HomePage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const PrivacyPage = lazy(() => import('@/pages/privacy/PrivacyPage'))
const UserDetailPage = lazy(() => import('@/pages/users/UserDetailPage'))
const UsersListPage = lazy(() => import('@/pages/users/UsersListPage'))

function page(Component: LazyExoticComponent<ComponentType>) {
  return (
    <Suspense fallback={<PageLoader label="Carregando…" />}>
      <Component />
    </Suspense>
  )
}

export const router = createBrowserRouter([
  { path: paths.login, element: <LoginPage /> },
  { path: paths.forgotPassword, element: page(ForgotPasswordPage) },
  { path: paths.resetPassword, element: page(ResetPasswordPage) },
  {
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: page(HomePage) },
      { path: 'conta', element: page(ChangePasswordPage) },
      { path: 'conteudo', element: <Navigate to={paths.contentTab('livros')} replace /> },
      { path: 'conteudo/generos', element: page(GenresPage) },
      { path: 'conteudo/lazer/novo', element: page(LeisureFormPage) },
      { path: 'conteudo/lazer/:id/editar', element: page(LeisureFormPage) },
      { path: 'conteudo/:tab', element: page(ContentListPage) },
      { path: 'conteudo/:tab/novo', element: page(MediaEditPage) },
      { path: 'conteudo/:tab/:id/editar', element: page(MediaEditPage) },
      { path: 'usuarios', element: page(UsersListPage) },
      { path: 'usuarios/:id', element: page(UserDetailPage) },
      { path: 'privacidade', element: page(PrivacyPage) },
      { path: '*', element: page(NotFoundPage) },
    ],
  },
  { path: '*', element: <Navigate to={paths.login} replace /> },
])
