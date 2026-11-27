export default function Loading() {
  return (
    <div className="min-h-[60vh] bg-cotton flex flex-col items-center justify-center p-8 w-full h-full">
      <div className="w-10 h-10 border-4 border-parchment border-t-caramel rounded-full animate-spin mb-4" />
      <p className="text-xs font-medium text-slate-muted animate-pulse">Loading registry...</p>
    </div>
  )
}
