-- Top mover entry tracking
-- Stores the current membership of top gainers/losers and a history of new entries

CREATE TABLE IF NOT EXISTS public.top_mover_active_members (
    list_type TEXT NOT NULL CHECK (list_type IN ('gainer', 'loser')),
    symbol TEXT NOT NULL,
    trading_date DATE NOT NULL,
    rank INT NOT NULL,
    percent_change NUMERIC(10, 4) NOT NULL,
    last_price NUMERIC(10, 2) NOT NULL,
    snapshot_updated_at TIMESTAMPTZ NOT NULL,
    seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (list_type, symbol)
);

CREATE TABLE IF NOT EXISTS public.top_mover_entry_events (
    id BIGSERIAL PRIMARY KEY,
    list_type TEXT NOT NULL CHECK (list_type IN ('gainer', 'loser')),
    symbol TEXT NOT NULL,
    trading_date DATE NOT NULL,
    entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rank_at_entry INT NOT NULL,
    percent_change_at_entry NUMERIC(10, 4),
    last_price_at_entry NUMERIC(10, 2),
    snapshot_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_top_mover_active_members_seen_at
    ON public.top_mover_active_members(seen_at DESC);

CREATE INDEX IF NOT EXISTS idx_top_mover_active_members_trading_date
    ON public.top_mover_active_members(trading_date DESC, list_type, rank);

CREATE INDEX IF NOT EXISTS idx_top_mover_entry_events_trading_date
    ON public.top_mover_entry_events(trading_date DESC, list_type, entered_at DESC);

CREATE INDEX IF NOT EXISTS idx_top_mover_entry_events_symbol
    ON public.top_mover_entry_events(symbol, entered_at DESC);

ALTER TABLE public.top_mover_active_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.top_mover_entry_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access on top_mover_active_members" ON public.top_mover_active_members;
DROP POLICY IF EXISTS "Allow service role full access on top_mover_active_members" ON public.top_mover_active_members;
DROP POLICY IF EXISTS "Allow public read access on top_mover_entry_events" ON public.top_mover_entry_events;
DROP POLICY IF EXISTS "Allow service role full access on top_mover_entry_events" ON public.top_mover_entry_events;

CREATE POLICY "Allow public read access on top_mover_active_members"
    ON public.top_mover_active_members
    FOR SELECT
    USING (true);

CREATE POLICY "Allow service role full access on top_mover_active_members"
    ON public.top_mover_active_members
    FOR ALL
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public read access on top_mover_entry_events"
    ON public.top_mover_entry_events
    FOR SELECT
    USING (true);

CREATE POLICY "Allow service role full access on top_mover_entry_events"
    ON public.top_mover_entry_events
    FOR ALL
    USING (true)
    WITH CHECK (true);

GRANT SELECT ON public.top_mover_active_members TO anon, authenticated;
GRANT ALL ON public.top_mover_active_members TO service_role;

GRANT SELECT ON public.top_mover_entry_events TO anon, authenticated;
GRANT ALL ON public.top_mover_entry_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE top_mover_entry_events_id_seq TO service_role;

COMMENT ON TABLE public.top_mover_active_members IS 'Tracks the current top gainer/loser members for the active trading day';
COMMENT ON TABLE public.top_mover_entry_events IS 'Stores a history of stocks entering the top gainer/loser lists with timestamps';
