'use client'

import { useTheme, ThemePreference } from './ThemeProvider'
import { Sun, Moon, Laptop } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

export default function ThemeToggle({
  variant = 'compact',
}: {
  variant?: 'compact' | 'segmented'
}) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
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
        className="inline-flex p-1 rounded-2xl bg-parchment-light/70 dark:bg-[#25211D] border border-parchment dark:border-[#38312B] text-xs"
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
                  ? 'bg-white dark:bg-[#342D26] text-ink dark:text-[#F5EDE4] shadow-xs font-semibold'
                  : 'text-slate-muted dark:text-[#A89587] hover:text-ink dark:hover:text-[#F5EDE4]'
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
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Current theme: ${theme}. Click to change appearance`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title="Toggle Day / Night Appearance"
        className="p-2 rounded-xl border border-parchment dark:border-[#38312B] bg-white/80 dark:bg-[#1E1B18] text-ink dark:text-[#F5EDE4] hover:bg-parchment-light dark:hover:bg-[#2C2621] transition-all cursor-pointer flex items-center justify-center min-h-[40px] min-w-[40px] shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
      >
        {resolvedTheme === 'dark' ? (
          <Moon className="w-4 h-4 text-[#FFD7A6] stroke-[2.2]" />
        ) : (
          <Sun className="w-4 h-4 text-caramel stroke-[2.2]" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Theme selection"
          className="absolute right-0 mt-2 w-36 rounded-2xl bg-white dark:bg-[#1E1B18] border border-parchment dark:border-[#38312B] shadow-xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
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
                ? 'bg-parchment-light dark:bg-[#2C2621] text-mocha dark:text-[#EAD9C4] font-semibold'
                : 'text-slate-muted dark:text-[#A89587] hover:text-ink dark:hover:text-[#F5EDE4] hover:bg-parchment-light/50 dark:hover:bg-[#25211D]'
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
                ? 'bg-parchment-light dark:bg-[#2C2621] text-mocha dark:text-[#EAD9C4] font-semibold'
                : 'text-slate-muted dark:text-[#A89587] hover:text-ink dark:hover:text-[#F5EDE4] hover:bg-parchment-light/50 dark:hover:bg-[#25211D]'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-[#FFD7A6]" />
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
                ? 'bg-parchment-light dark:bg-[#2C2621] text-mocha dark:text-[#EAD9C4] font-semibold'
                : 'text-slate-muted dark:text-[#A89587] hover:text-ink dark:hover:text-[#F5EDE4] hover:bg-parchment-light/50 dark:hover:bg-[#25211D]'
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
