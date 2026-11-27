'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { parseAppError } from '@/lib/error-utils'
import Link from 'next/link'
import {
  AlertOctagon,
  RefreshCw,
  Home,
  Terminal,
  Copy,
  Check,
  Database,
} from 'lucide-react'

export default function ErrorPage({
  error,
  reset,
  retry,
}: {
  error: unknown
  reset?: () => void
  retry?: () => void
}) {
  const pathname = usePathname()
  const [copied, setCopied] = useState(false)
  const [showTechnical, setShowTechnical] = useState(false)

  const isProd = process.env.NODE_ENV === 'production'
  const errorInfo = parseAppError(error)
  const errObj = error instanceof Error ? error : null
  const displayMessage = isProd ? errorInfo.message : (errObj?.message || errorInfo.message)
  const digest =
    error && typeof error === 'object' && 'digest' in error && (error as { digest?: unknown }).digest
      ? String((error as { digest?: unknown }).digest)
      : undefined
  const stack = !isProd ? errObj?.stack : undefined
  const hasTechnical = Boolean(digest || errorInfo.code || stack)

  const isDashboard = pathname?.startsWith('/dashboard')
  const homeHref = isDashboard ? '/dashboard' : '/?home=1'
  const homeLabel = isDashboard ? 'Return to Studio' : 'Return to Wishlink'

  useEffect(() => {
    if (isProd) {
      console.error('Wishlink Application Error:', errorInfo.code || 'APP_ERROR', digest || '')
    } else {
      console.error('Wishlink Application Error:', error)
    }
  }, [error, isProd, errorInfo.code, digest])

  const handleCopy = async () => {
    const report = {
      title: errorInfo.title,
      message: displayMessage,
      digest,
      code: errorInfo.code,
      ...(stack ? { stack } : {}),
      path: typeof window !== 'undefined' ? window.location.pathname : '',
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

  const handleTryAgain = () => {
    if (retry) {
      retry()
    } else if (reset) {
      reset()
    }
  }

  return (
    <main className="min-h-screen bg-cotton flex flex-col items-center justify-center p-4 sm:p-6 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-xl w-full paper-tag rounded-3xl p-6 sm:p-8 border border-parchment md-elevation-2 space-y-6">
        {/* Header Icon & Badges */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-ribbon-light border border-ribbon/30 flex items-center justify-center text-ribbon shadow-2xs">
              {errorInfo.isDatabaseError ? (
                <Database className="w-6 h-6 stroke-[2.2]" />
              ) : (
                <AlertOctagon className="w-6 h-6 stroke-[2.2]" />
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-ribbon">
                {errorInfo.isDatabaseError ? 'Database Observability Alert' : 'System Notice'}
              </span>
              <h1 className="text-lg sm:text-xl font-serif font-bold text-ink">
                {errorInfo.title}
              </h1>
            </div>
          </div>

          {errorInfo.code && (
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-parchment-light border border-parchment text-ink">
              ERR_{errorInfo.code}
            </span>
          )}
        </div>

        {/* User-friendly explanation */}
        <div className="p-4 rounded-2xl bg-parchment-light/60 border border-parchment space-y-2">
          <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
            {displayMessage}
          </p>
          {errorInfo.suggestion && (
            <p className="text-xs text-ink font-semibold">
              {errorInfo.suggestion}
            </p>
          )}
        </div>

        {/* Action Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleTryAgain}
            className="posh-button-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-semibold cursor-pointer shadow-xs min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>

          <Link
            href={homeHref}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-semibold bg-surface-paper border border-parchment text-ink hover:bg-parchment-light transition-colors min-h-[44px] shadow-2xs"
          >
            <Home className="w-4 h-4 text-caramel" />
            <span>{homeLabel}</span>
          </Link>
        </div>

        {/* Technical Diagnostics Accordion */}
        <div className="border-t border-parchment pt-4 space-y-3">
          <div className="flex items-center justify-between">
            {hasTechnical ? (
              <button
                type="button"
                onClick={() => setShowTechnical(!showTechnical)}
                className="text-xs text-slate-muted hover:text-ink font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer py-1"
              >
                <Terminal className="w-3.5 h-3.5 text-caramel" />
                <span>{showTechnical ? 'Hide Technical Diagnostics' : 'Inspect Error Diagnostics'}</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="text-xs font-semibold text-slate-muted hover:text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer py-1"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-spruce" />
                  <span className="text-spruce">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Report</span>
                </>
              )}
            </button>
          </div>

          {showTechnical && hasTechnical && (
            <div className="rounded-2xl bg-surface-paper p-4 border border-parchment font-mono text-[11px] space-y-2 text-ink/90 overflow-x-auto max-h-56">
              {digest && (
                <div>
                  <strong className="text-ribbon">Digest:</strong> {digest}
                </div>
              )}
              {errorInfo.code && (
                <div>
                  <strong className="text-caramel">Code:</strong> {errorInfo.code}
                </div>
              )}
              {stack && (
                <div className="pt-2 border-t border-parchment/60 whitespace-pre text-[10px] leading-tight text-slate-muted">
                  {stack}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
