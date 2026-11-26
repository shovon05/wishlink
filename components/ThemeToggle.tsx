'use client'

import { useTheme, ThemePreference } from './ThemeProvider'
import { Sun, Moon, Laptop } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

/**
 * WCAG 2.2 AA compliant day / night theme selector with crisp tactile feedback
 * and keyboard / screen reader accessibility.
 */
export function ThemeToggle({
  variant = 'compact',
}: {
  variant?: 'compact' | 'segmented'
}) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  if (variant === 'segmented') {
    const options: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
      { value: 'light', label: 'Day', icon: <Sun className="w-3.5 h-3.5 text-[#FF7D2D]" /> },
      { value: 'system', label: 'System', icon: <Laptop className="w-3.5 h-3.5 text-caramel" /> },
      { value: 'dark', label: 'Night', icon: <Moon className="w-3.5 h-3.5 text-[#FAC846]" /> },
    ]

    return (
      <div
        role="group"
        aria-label="Appearance Mode"
        className="inline-flex p-1 rounded-2xl bg-parchment-light border border-parchment text-xs"
      >
        {options.map((opt) => {
          const isActive = theme === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTheme(opt.value)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer min-h-[32px] ${
                isActive
                  ? 'bg-surface-paper text-ink shadow-xs font-semibold border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Current appearance: ${theme}. Click to change.`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title="Toggle Day / Night Appearance"
        className="p-2 rounded-xl border border-parchment bg-surface-paper text-ink hover:bg-parchment-light transition-all cursor-pointer flex items-center justify-center min-h-[40px] min-w-[40px] shadow-2xs"
      >
        {resolvedTheme === 'dark' ? (
          <Moon className="w-4 h-4 text-[#FAC846] stroke-[2.2]" />
        ) : (
          <Sun className="w-4 h-4 text-[#FF7D2D] stroke-[2.2]" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Theme selection"
          className="absolute right-0 mt-2 w-40 rounded-2xl bg-surface-paper border border-parchment md-elevation-3 py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setTheme('light')
              setIsOpen(false)
            }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
              theme === 'light'
                ? 'bg-parchment-light text-ink font-semibold'
                : 'text-slate-muted hover:text-ink hover:bg-parchment-light/60'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-[#FF7D2D]" />
            <span>Day Mode</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setTheme('dark')
              setIsOpen(false)
            }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'bg-parchment-light text-ink font-semibold'
                : 'text-slate-muted hover:text-ink hover:bg-parchment-light/60'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-[#FAC846]" />
            <span>Night Mode</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setTheme('system')
              setIsOpen(false)
            }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
              theme === 'system'
                ? 'bg-parchment-light text-ink font-semibold'
                : 'text-slate-muted hover:text-ink hover:bg-parchment-light/60'
            }`}
          >
            <Laptop className="w-3.5 h-3.5 text-caramel" />
            <span>System Default</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default ThemeToggle
