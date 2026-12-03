import { useState } from 'react'
import Brand from '../components/Brand'
import { apiRequest } from '../services/api'

type Props = {
  onAuthenticated: (result: any) => void
}

export default function Login({ onAuthenticated }: Props) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()

    setLoading(true)
    setError('')

    try {
      const result = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email })
      })

      onAuthenticated(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-art">
        <div className="art-glow" />
        <Brand />

        <div className="login-message">
          <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
          <h1>Learn. Build.<br /><em>Become.</em></h1>
          <p>Your internship journey, all in one place.</p>
        </div>

        <div className="art-footer">INTERNNET · INTERN PORTAL</div>
      </section>

      <section className="login-panel">
        <div className="login-box">
          <div className="mobile-brand"><Brand /></div>

          <span className="eyebrow">WELCOME TO INTERNNET</span>

          <h2>Sign in to your<br />internship space.</h2>

          <p className="muted">
            Enter the email address associated with your enrollment.
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">Email address</label>

            <div className="input-wrap">
              <i className="bi bi-envelope" />

              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              className="btn-primary-wide"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Continue'}
              <i className="bi bi-arrow-right" />
            </button>
          </form>

          {error && (
            <div className="auth-error">
              <i className="bi bi-exclamation-circle me-2" />
              {error}
            </div>
          )}

          <div className="login-note">
            <i className="bi bi-shield-check" />
            Access is available to interns enrolled in an active batch.
          </div>
        </div>

        <div className="login-copyright">
          © 2026 InternNet. All rights reserved.
        </div>
      </section>
    </main>
  )
}