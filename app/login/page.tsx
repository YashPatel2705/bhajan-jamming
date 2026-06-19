import LoginForm from '@/components/LoginForm'

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  return <LoginForm searchParams={searchParams} />
}
