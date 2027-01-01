'use client'

interface TopMoverEntry {
    symbol: string
    enteredAt: string
    rankAtEntry: number
    percentChangeAtEntry: number | null
    lastPriceAtEntry?: number | null
}

interface TopMoverEntriesSectionProps {
    title: string
    emptyLabel: string
    tone: 'gainer' | 'loser'
    entries: TopMoverEntry[]
    onEntryClick: (symbol: string) => void
}

function formatEntryTimestamp(timestamp: string): string {
    return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    }).format(new Date(timestamp))
}

export default function TopMoverEntriesSection({
    title,
    emptyLabel,
    tone,
    entries,
    onEntryClick,
}: TopMoverEntriesSectionProps) {
    const accentClass = tone === 'gainer' ? 'bg-green-500' : 'bg-red-500'
    const changeClass = tone === 'gainer' ? 'text-green-600' : 'text-red-600'
    const hoverClass = tone === 'gainer' ? 'hover:bg-green-50' : 'hover:bg-red-50'

    return (
        <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-2 pt-1">
                <div className={`w-5 h-1 rounded-full ${accentClass}`}></div>
                <h4 className="text-xs sm:text-sm font-bold text-gray-700">{title}</h4>
            </div>

            {entries.length === 0 ? (
                <div className="text-xs sm:text-sm text-gray-500">{emptyLabel}</div>
            ) : (
                <div className="space-y-1.5 sm:space-y-2">
                    {entries.map((entry) => (
                        <button
                            key={`${entry.symbol}-${entry.enteredAt}-${entry.rankAtEntry}`}
                            type="button"
                            onClick={() => onEntryClick(entry.symbol)}
                            className={`w-full rounded-lg p-2 text-left transition-colors ${hoverClass}`}
                        >
                            <div className="flex items-center justify-between gap-2 sm:gap-3">
                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <span className="text-xs font-bold text-gray-400 w-5 sm:w-6 flex-shrink-0">
                                        {entry.rankAtEntry}
                                    </span>
                                    <div className="min-w-0">
                                        <div className="font-semibold text-xs sm:text-sm text-gray-900">
                                            {entry.symbol}
                                        </div>
                                        <div className="text-[10px] sm:text-xs text-gray-500">
                                            Entered: {formatEntryTimestamp(entry.enteredAt)}
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                    {entry.lastPriceAtEntry != null && (
                                        <div className="font-semibold text-xs sm:text-sm text-gray-900">
                                            ₹{entry.lastPriceAtEntry.toFixed(2)}
                                        </div>
                                    )}
                                    {entry.percentChangeAtEntry != null && (
                                        <div className={`text-[10px] sm:text-xs font-bold ${changeClass}`}>
                                            {entry.percentChangeAtEntry > 0 ? '+' : ''}
                                            {entry.percentChangeAtEntry.toFixed(2)}%
                                        </div>
                                    )}
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
