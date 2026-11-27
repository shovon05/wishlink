'use client'

import { useEffect, useState } from 'react'
import { parseAppError } from '@/lib/error-utils'
import { AlertOctagon, RefreshCw, Copy, Check, Database } from 'lucide-react'

export default function GlobalError({
  error,
  reset,
  retry,
}: {
  error: unknown
  reset?: () => void
  retry?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const isProd = process.env.NODE_ENV === 'production'
  const errorInfo = parseAppError(error)
  const errObj = error instanceof Error ? error : null
  const displayMessage = isProd ? errorInfo.message : (errObj?.message || errorInfo.message)
  const digest =
    error && typeof error === 'object' && 'digest' in error && (error as { digest?: unknown }).digest
      ? String((error as { digest?: unknown }).digest)
      : undefined
  const stack = !isProd ? errObj?.stack : undefined

  useEffect(() => {
    if (isProd) {
      console.error('Wishlink Root Level Error:', errorInfo.code || 'APP_ERROR', digest || '')
    } else {
      console.error('Wishlink Root Level Error:', error)
    }
  }, [error, isProd, errorInfo.code, digest])

  const handleCopy = async () => {
    const report = {
      title: errorInfo.title,
      message: displayMessage,
      digest,
      code: errorInfo.code,
      ...(stack ? { stack } : {}),
      timestamp: new Date().toISOString(),
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  const handleReload = () => {
    if (retry) {
      retry()
    } else if (reset) {
      reset()
    }
  }

  return (
    <html lang="en">
      <body style={{ backgroundColor: '#F6F8F7', color: '#233C4B', fontFamily: 'system-ui, sans-serif' }}>
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ maxWidth: '32rem', width: '100%', backgroundColor: '#ffffff', borderRadius: '1.5rem', padding: '2rem', border: '1px solid #D3DFE0', boxShadow: '0 8px 24px -4px rgba(35, 60, 75, 0.12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '3rem', height: '3rem', borderRadius: '1rem', backgroundColor: 'rgba(255, 125, 45, 0.14)', border: '1px solid rgba(255, 125, 45, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#C84B06' }}>
                {errorInfo.isDatabaseError ? <Database style={{ width: '1.5rem', height: '1.5rem' }} /> : <AlertOctagon style={{ width: '1.5rem', height: '1.5rem' }} />}
              </div>
              <div>
                <span style={{ fontSize: '0.625rem', textTransform: 'uppercase', fontWeight: 'bold', letterSpacing: '0.05em', color: '#C84B06' }}>
                  {errorInfo.isDatabaseError ? 'Database System Exception' : 'Application Exception'}
                </span>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 'bold', margin: '0.25rem 0 0 0', color: '#233C4B' }}>
                  {errorInfo.title}
                </h1>
              </div>
            </div>

            <div style={{ padding: '1rem', borderRadius: '1rem', backgroundColor: '#EAF0F0', border: '1px solid #D3DFE0', marginBottom: '1.5rem' }}>
              <p style={{ fontSize: '0.875rem', lineHeight: '1.5', margin: 0, color: '#233C4B' }}>
                {displayMessage}
              </p>
              {errorInfo.suggestion && (
                <p style={{ fontSize: '0.75rem', color: '#325062', fontWeight: '600', marginTop: '0.5rem', marginBottom: 0 }}>
                  {errorInfo.suggestion}
                </p>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleReload}
                style={{
                  flex: '1',
                  minHeight: '2.75rem',
                  backgroundColor: '#233C4B',
                  color: '#F6F8F7',
                  border: 'none',
                  borderRadius: '0.875rem',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                <RefreshCw style={{ width: '1rem', height: '1rem', color: '#FAC846' }} />
                <span>Reload Application</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                style={{
                  minHeight: '2.75rem',
                  backgroundColor: '#ffffff',
                  color: '#325062',
                  border: '1px solid #D3DFE0',
                  borderRadius: '0.875rem',
                  fontSize: '0.75rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  padding: '0 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.375rem',
                }}
              >
                {copied ? <Check style={{ width: '0.875rem', height: '0.875rem', color: '#2E6457' }} /> : <Copy style={{ width: '0.875rem', height: '0.875rem' }} />}
                <span>{copied ? 'Copied' : 'Copy Report'}</span>
              </button>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}
