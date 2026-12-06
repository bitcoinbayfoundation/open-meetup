'use client'

import { useState, type SyntheticEvent } from 'react'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import config from '@/site.config'
import { AUTH_INPUT_CLASS, ErrorBanner, Prompt, SubmitButton } from '../form-ui'

export default function AdminSignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')

    setLoading(true)

    const { error: signUpError } = await authClient.signUp.email({
      name,
      email,
      password,
    })

    if (signUpError) {
      setError(signUpError.message ?? 'Something went wrong.')
      setLoading(false)
      return
    }

    router.push('/admin')
  }

  return (
    <main className="scanlines flex min-h-screen items-center justify-center bg-t-dark">
      <div className="w-full max-w-md px-6">
        <Prompt command="useradd --admin" />

        <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          sign up<span className="glow text-t-accent">.</span>
        </h1>

        <ErrorBanner message={error} />

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="name"
            className={AUTH_INPUT_CLASS}
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={`you@${config.contact.domain}`}
            className={AUTH_INPUT_CLASS}
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password (min 8 chars)"
            className={AUTH_INPUT_CLASS}
          />
          <SubmitButton disabled={loading}>
            {loading ? 'creating account...' : 'create account'}
          </SubmitButton>
        </form>

        <div className="mt-6">
          <Link
            href="/admin/login"
            className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
          >
            already have an account? sign in
          </Link>
        </div>

        <div className="mt-8 font-mono text-[0.6rem] text-t-surface/30">
          <span className="text-t-accent/50">$</span> approved emails only_
        </div>
      </div>
    </main>
  )
}
