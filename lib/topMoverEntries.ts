import { supabaseAdmin } from '@/lib/supabase'

export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
export const TOP_MOVER_LIMIT = 10
export const TOP_MOVER_ENTRY_LIMIT = 10

export type TopMoverListType = 'gainer' | 'loser'

export interface TopMoverStockRow {
    symbol: string
    open_price: number | string
    last_price: number | string
    percent_change: number | string
    volume?: number | string | null
    updated_at?: string | null
    prev_close?: number | string | null
}

export interface TopMoverActiveMember {
    list_type: TopMoverListType
    symbol: string
    trading_date: string
    rank: number
    percent_change: number
    last_price: number
    snapshot_updated_at: string
    seen_at: string
}

export interface TopMoverEntryEvent {
    id?: number
    list_type: TopMoverListType
    symbol: string
    trading_date: string
    entered_at: string
    rank_at_entry: number
    percent_change_at_entry: number | null
    last_price_at_entry: number | null
    snapshot_updated_at: string | null
}

function toNumber(value: unknown): number {
    if (typeof value === 'number') return value
    if (typeof value === 'string') return Number(value)
    return 0
}

export function toIstDateString(date: Date): string {
    return new Date(date.getTime() + IST_OFFSET_MS).toISOString().split('T')[0]
}

export function getTradingDateInIst(referenceDate: string | Date = new Date()): string {
    const value = typeof referenceDate === 'string' ? new Date(referenceDate) : referenceDate
    return toIstDateString(value)
}

export function isMissingRelationError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
        return false
    }

    const message = 'message' in error && typeof error.message === 'string'
        ? error.message.toLowerCase()
        : ''

    const code = 'code' in error && typeof error.code === 'string'
        ? error.code
        : ''

    return code === '42P01'
        || (message.includes('relation') && message.includes('does not exist'))
        || message.includes('could not find the table')
}

export function getTopMoversFromStocks<T extends { percent_change: unknown }>(
    allStocks: T[],
    limit: number = TOP_MOVER_LIMIT
): { gainers: T[]; losers: T[] } {
    const gainers = [...allStocks]
        .filter((stock) => toNumber(stock.percent_change) > 0)
        .sort((a, b) => toNumber(b.percent_change) - toNumber(a.percent_change))
        .slice(0, limit)

    const losers = [...allStocks]
        .filter((stock) => toNumber(stock.percent_change) < 0)
        .sort((a, b) => toNumber(a.percent_change) - toNumber(b.percent_change))
        .slice(0, limit)

    return { gainers, losers }
}

function buildActiveMembers(
    gainers: TopMoverStockRow[],
    losers: TopMoverStockRow[],
    tradingDate: string,
    runTimestamp: string
): TopMoverActiveMember[] {
    return [
        ...gainers.map((stock, index) => ({
            list_type: 'gainer' as const,
            symbol: stock.symbol,
            trading_date: tradingDate,
            rank: index + 1,
            percent_change: toNumber(stock.percent_change),
            last_price: toNumber(stock.last_price),
            snapshot_updated_at: runTimestamp,
            seen_at: runTimestamp,
        })),
        ...losers.map((stock, index) => ({
            list_type: 'loser' as const,
            symbol: stock.symbol,
            trading_date: tradingDate,
            rank: index + 1,
            percent_change: toNumber(stock.percent_change),
            last_price: toNumber(stock.last_price),
            snapshot_updated_at: runTimestamp,
            seen_at: runTimestamp,
        })),
    ]
}

function buildEntryEvents(
    activeMembers: TopMoverActiveMember[],
    previousKeys: Set<string>,
    runTimestamp: string
): TopMoverEntryEvent[] {
    return activeMembers
        .filter((member) => !previousKeys.has(`${member.list_type}:${member.symbol}`))
        .map((member) => ({
            list_type: member.list_type,
            symbol: member.symbol,
            trading_date: member.trading_date,
            entered_at: runTimestamp,
            rank_at_entry: member.rank,
            percent_change_at_entry: member.percent_change,
            last_price_at_entry: member.last_price,
            snapshot_updated_at: member.snapshot_updated_at,
        }))
}

export async function syncTopMoverEntryTracking(runTimestamp: string, tradingDate: string) {
    const { data: allStocks, error: stockFetchError } = await supabaseAdmin
        .from('stock_snapshots')
        .select('symbol, open_price, last_price, percent_change, volume, updated_at')
        .order('percent_change', { ascending: false })

    if (stockFetchError) {
        throw stockFetchError
    }

    const { gainers, losers } = getTopMoversFromStocks((allStocks || []) as TopMoverStockRow[])
    const activeMembers = buildActiveMembers(gainers, losers, tradingDate, runTimestamp)

    if (activeMembers.length === 0) {
        return {
            tracked: false,
            gainers: 0,
            losers: 0,
            eventsInserted: 0,
        }
    }

    const { data: previousMembers, error: previousMembersError } = await supabaseAdmin
        .from('top_mover_active_members')
        .select('list_type, symbol, trading_date')

    if (previousMembersError) {
        if (isMissingRelationError(previousMembersError)) {
            return {
                tracked: false,
                skippedReason: 'missing_tables',
                gainers: gainers.length,
                losers: losers.length,
                eventsInserted: 0,
            }
        }

        throw previousMembersError
    }

    const previousKeys = new Set(
        (previousMembers || [])
            .filter((member: { trading_date: string }) => member.trading_date === tradingDate)
            .map((member: { list_type: TopMoverListType; symbol: string }) => `${member.list_type}:${member.symbol}`)
    )

    const entryEvents = buildEntryEvents(activeMembers, previousKeys, runTimestamp)

    const { error: upsertActiveError } = await supabaseAdmin
        .from('top_mover_active_members')
        .upsert(activeMembers, {
            onConflict: 'list_type,symbol',
            ignoreDuplicates: false,
        })

    if (upsertActiveError) {
        if (isMissingRelationError(upsertActiveError)) {
            return {
                tracked: false,
                skippedReason: 'missing_tables',
                gainers: gainers.length,
                losers: losers.length,
                eventsInserted: 0,
            }
        }

        throw upsertActiveError
    }

    const { error: cleanupActiveError } = await supabaseAdmin
        .from('top_mover_active_members')
        .delete()
        .lt('seen_at', runTimestamp)

    if (cleanupActiveError && !isMissingRelationError(cleanupActiveError)) {
        throw cleanupActiveError
    }

    if (entryEvents.length > 0) {
        const { error: insertEventsError } = await supabaseAdmin
            .from('top_mover_entry_events')
            .insert(entryEvents)

        if (insertEventsError) {
            if (isMissingRelationError(insertEventsError)) {
                return {
                    tracked: false,
                    skippedReason: 'missing_tables',
                    gainers: gainers.length,
                    losers: losers.length,
                    eventsInserted: 0,
                }
            }

            throw insertEventsError
        }
    }

    return {
        tracked: true,
        gainers: gainers.length,
        losers: losers.length,
        eventsInserted: entryEvents.length,
    }
}

export async function fetchRecentTopMoverEntries(
    tradingDate: string,
    limit: number = TOP_MOVER_ENTRY_LIMIT
): Promise<{ gainers: TopMoverEntryEvent[]; losers: TopMoverEntryEvent[] }> {
    const { data, error } = await supabaseAdmin
        .from('top_mover_entry_events')
        .select('id, list_type, symbol, trading_date, entered_at, rank_at_entry, percent_change_at_entry, last_price_at_entry, snapshot_updated_at')
        .eq('trading_date', tradingDate)
        .order('entered_at', { ascending: false })

    if (error) {
        if (isMissingRelationError(error)) {
            return { gainers: [], losers: [] }
        }

        throw error
    }

    const rows = (data || []).map((item: any) => ({
        id: item.id,
        list_type: item.list_type,
        symbol: item.symbol,
        trading_date: item.trading_date,
        entered_at: item.entered_at,
        rank_at_entry: item.rank_at_entry,
        percent_change_at_entry: item.percent_change_at_entry != null ? toNumber(item.percent_change_at_entry) : null,
        last_price_at_entry: item.last_price_at_entry != null ? toNumber(item.last_price_at_entry) : null,
        snapshot_updated_at: item.snapshot_updated_at,
    })) as TopMoverEntryEvent[]

    return {
        gainers: rows.filter((row) => row.list_type === 'gainer').slice(0, limit),
        losers: rows.filter((row) => row.list_type === 'loser').slice(0, limit),
    }
}
