'use client'

import { useTheme, ThemePreference } from './ThemeProvider'
import { Sun, Moon, Laptop } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

/**
 * WCAG 2.2 AA compliant luxury day / night theme selector with tactile feedback
 * and full screen reader / keyboard accessibility.
 */
export function ThemeToggle({
  variant = 'compact',
}: {
  variant?: 'compact' | 'segmented'
}) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close dropdown on outside click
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

  // Close dropdown on Escape key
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
      { value: 'light', label: 'Day', icon: <Sun className="w-3.5 h-3.5" /> },
      { value: 'system', label: 'System', icon: <Laptop className="w-3.5 h-3.5" /> },
      { value: 'dark', label: 'Night', icon: <Moon className="w-3.5 h-3.5" /> },
    ]

    return (
      <div
        role="group"
        aria-label="Appearance Mode"
        className="inline-flex p-1 rounded-2xl bg-parchment-light/70 dark:bg-[#162920] border border-parchment dark:border-[#23392E] text-xs"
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
                  ? 'bg-white dark:bg-[#1B3227] text-ink dark:text-[#F4F0E5] shadow-xs font-semibold'
                  : 'text-slate-muted dark:text-[#9EAF9F] hover:text-ink dark:hover:text-[#F4F0E5]'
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
        className="p-2 rounded-xl border border-parchment dark:border-[#23392E] bg-white/80 dark:bg-[#14251D] text-ink dark:text-[#F4F0E5] hover:bg-parchment-light dark:hover:bg-[#1B3227] transition-all cursor-pointer flex items-center justify-center min-h-[40px] min-w-[40px] shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
      >
        {resolvedTheme === 'dark' ? (
          <Moon className="w-4 h-4 text-[#C7B48A] stroke-[2.2]" />
        ) : (
          <Sun className="w-4 h-4 text-caramel stroke-[2.2]" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Theme selection"
          className="absolute right-0 mt-2 w-36 rounded-2xl bg-white dark:bg-[#14251D] border border-parchment dark:border-[#23392E] shadow-xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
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
                ? 'bg-parchment-light dark:bg-[#1B3227] text-mocha dark:text-[#F4F0E5] font-semibold'
                : 'text-slate-muted dark:text-[#9EAF9F] hover:text-ink dark:hover:text-[#F4F0E5] hover:bg-parchment-light/50 dark:hover:bg-[#162920]'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-caramel" />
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
                ? 'bg-parchment-light dark:bg-[#1B3227] text-mocha dark:text-[#F4F0E5] font-semibold'
                : 'text-slate-muted dark:text-[#9EAF9F] hover:text-ink dark:hover:text-[#F4F0E5] hover:bg-parchment-light/50 dark:hover:bg-[#162920]'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-[#C7B48A]" />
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
                ? 'bg-parchment-light dark:bg-[#1B3227] text-mocha dark:text-[#F4F0E5] font-semibold'
                : 'text-slate-muted dark:text-[#9EAF9F] hover:text-ink dark:hover:text-[#F4F0E5] hover:bg-parchment-light/50 dark:hover:bg-[#162920]'
            }`}
          >
            <Laptop className="w-3.5 h-3.5 text-slate-muted" />
            <span>System Default</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default ThemeToggle
