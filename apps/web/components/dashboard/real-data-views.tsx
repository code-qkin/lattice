'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Blocks,
  CheckCircle2,
  Database,
  Gauge,
  Network,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export type EcosystemFilter = 'ALL' | 'EVM' | 'SOL';

type DashboardEvent = {
  eventId: string;
  chainId: string;
  ecosystem: 'EVM' | 'SOLANA';
  eventType: string;
  source: string;
  receivedAt: string;
  chainTimestamp: string | null;
  blockNumberOrSlot: string | null;
  providerLatencyMs: number | null;
};

type ProviderActivity = {
  providerId: string;
  chainId: string;
  ecosystem: 'EVM' | 'SOLANA';
  eventsSeen: number;
  averageLatencyMs: number | null;
  lastSeenAt: string | null;
  latencyEwmaMs: number;
  successes: number;
  failures: number;
  consecutiveFailures: number;
  headLag: number;
  wsConnected: boolean;
  status: 'healthy' | 'degraded' | 'down' | 'stale';
  score: number;
  observedAt: string;
  heartbeatAgeMs: number;
  winAgeMs: number | null;
  raceStatus: 'winning' | 'recent' | 'no_recent_win' | 'never_won';
};

type ApiResponse<T> = { data: T; generatedAt: string; source: string };

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
).replace(/\/$/, '');

function usePolling<T>(path: string, intervalMs = 4_000) {
  const [data, setData] = useState<T | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const controllerRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const payload = (await response.json()) as ApiResponse<T>;
      setData(payload.data);
      setSource(payload.source);
      setError(null);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(
        caught instanceof Error ? caught.message : 'Unable to reach the API',
      );
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [path]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), intervalMs);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
      controllerRef.current?.abort();
    };
  }, [intervalMs, refresh]);

  return { data, source, error, isLoading, refresh };
}

function DataMetric({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
}) {
  return (
    <Card className="rounded-none border-0 border-r border-b bg-transparent py-0 shadow-none last:border-r-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{label}</span>
          <Icon className="size-4" />
        </div>
        <p className="mt-5 font-mono text-2xl tracking-[-0.04em]">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export function LiveFeedView({ ecosystem }: { ecosystem: EcosystemFilter }) {
  const query =
    ecosystem === 'ALL'
      ? ''
      : `&ecosystem=${ecosystem === 'SOL' ? 'SOLANA' : 'EVM'}`;
  const { data, source, error, isLoading, refresh } = usePolling<DashboardEvent[]>(
    `/api/v1/dashboard/events?limit=40${query}`,
  );
  const events = useMemo(() => data ?? [], [data]);
  const isReplay = source === 'postgres:replay';
  const metrics = useMemo(() => {
    const providers = new Set(events.map((event) => event.source));
    const latencies = events
      .map((event) => event.providerLatencyMs)
      .filter((latency): latency is number => latency !== null)
      .toSorted((left, right) => left - right);
    const median = latencies.length
      ? latencies[Math.floor(latencies.length / 2)]
      : null;
    return {
      providers: providers.size,
      median,
      latestHead:
        events.find((event) => event.blockNumberOrSlot)?.blockNumberOrSlot ??
        '—',
    };
  }, [events]);

  return (
    <>
      <section className="grid border-b sm:grid-cols-2 xl:grid-cols-4">
        <DataMetric
          label="Persisted events"
          value={String(events.length)}
          detail="Latest PostgreSQL records"
          icon={Database}
        />
        <DataMetric
          label="Active sources"
          value={String(metrics.providers)}
          detail="Observed in this result window"
          icon={Radio}
        />
        <DataMetric
          label="Latest head"
          value={metrics.latestHead}
          detail={
            ecosystem === 'ALL'
              ? 'Most recent chain height'
              : `${ecosystem} height`
          }
          icon={Blocks}
        />
        <DataMetric
          label="Median source lag"
          value={metrics.median === null ? '—' : `${metrics.median} ms`}
          detail="Chain time to provider receipt"
          icon={Gauge}
        />
      </section>

      <section className="grid min-h-[540px] xl:grid-cols-[1fr_340px]">
        <div className="border-b xl:border-b-0 xl:border-r">
          <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between lg:p-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--signal-lime)] opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-[var(--signal-lime)]" />
                </span>
                <h2 className="text-base font-medium">
                  Canonical event stream
                </h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Read-only events accepted by the worker and stored in
                PostgreSQL.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={isLoading}
            >
              <RefreshCw
                className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />{' '}
              Refresh
            </Button>
          </div>

          {error ? (
            <DataError message={error} onRetry={() => void refresh()} />
          ) : events.length === 0 && !isLoading ? (
            <EmptyData
              title="No persisted events yet"
              detail="Start the read-only ingestor and incoming chain events will appear here."
            />
          ) : (
            <div className="divide-y divide-dashed">
              {events.map((event) => (
                <article
                  key={event.eventId}
                  className="grid gap-3 p-4 transition-colors hover:bg-secondary/20 sm:grid-cols-[150px_1fr_auto] sm:items-center lg:px-6"
                >
                  <div>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {event.eventType}
                    </Badge>
                    <p className="mt-2 text-sm font-medium">
                      {chainName(event.chainId, event.ecosystem)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs text-foreground">
                      {event.eventId}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {event.source} · {formatAbsolute(event.receivedAt)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-sm">
                      #{event.blockNumberOrSlot ?? '—'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--signal-lime)]">
                      {formatAge(event.receivedAt)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="p-5 lg:p-6">
          <Badge className="border-[color:var(--signal-lime-dim)] bg-[var(--signal-lime-wash)] text-[var(--signal-lime)]">
            {isReplay ? 'REPLAY DATA' : 'REAL DATA'}
          </Badge>
          <h2 className="mt-5 text-base font-medium">Pipeline checkpoint</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Every row shown here has crossed the durable path—not just the
            browser.
          </p>
          <div className="mt-6 space-y-1">
            {[
              isReplay ? 'Replay ingress' : 'External WebSocket',
              'Chain ID guard',
              'Canonical normalizer',
              'NATS JetStream',
              'Redis dedupe',
              'PostgreSQL',
            ].map((step, index) => (
              <div
                key={step}
                className="flex items-center gap-3 rounded-md border bg-secondary/20 p-3"
              >
                <span className="grid size-6 place-items-center rounded-full bg-[var(--signal-lime-wash)] font-mono text-[10px] text-[var(--signal-lime)]">
                  {index + 1}
                </span>
                <span className="text-sm">{step}</span>
                <CheckCircle2 className="ml-auto size-4 text-[var(--signal-lime)]" />
              </div>
            ))}
          </div>
          <p className="mt-5 rounded-md border border-dashed p-3 text-xs leading-5 text-muted-foreground">
            Auto-refreshes every four seconds. Replay and real provider data
            remain separated by the API runtime mode.
          </p>
        </aside>
      </section>
    </>
  );
}

export function ProvidersView() {
  const { data, error, isLoading, refresh } = usePolling<ProviderActivity[]>(
    '/api/v1/dashboard/providers',
  );
  const { data: chains } = usePolling<Array<{ key: string; name: string; chainId: string; nativeSymbol: string; explorerUrl: string; confirmations: number; runtime: string }>>('/api/v1/chains');
  const providers = data ?? [];
  const connectedProviders = providers.filter(
    (provider) => provider.wsConnected && provider.status !== 'stale',
  ).length;
  const measuredRoundTrips = providers
    .map((provider) => provider.latencyEwmaMs)
    .filter((latency) => latency > 0);
  const averageRoundTrip = measuredRoundTrips.length
    ? Math.round(
        measuredRoundTrips.reduce((total, latency) => total + latency, 0) /
          measuredRoundTrips.length,
      )
    : null;

  return (
    <>
      <section className="grid border-b sm:grid-cols-2 xl:grid-cols-4">
        <DataMetric
          label="Observed providers"
          value={String(providers.length)}
          detail="Sources persisted by the worker"
          icon={Server}
        />
        <DataMetric
          label="Live connections"
          value={`${connectedProviders} / ${providers.length}`}
          detail="Fresh Redis heartbeats"
          icon={Activity}
        />
        <DataMetric
          label="Average WS round trip"
          value={averageRoundTrip === null ? '—' : `${averageRoundTrip} ms`}
          detail="Ping/pong EWMA across live feeds"
          icon={Gauge}
        />
        <DataMetric
          label="Execution routes"
          value="0"
          detail="Read-only M1 boundary"
          icon={ShieldCheck}
        />
      </section>

      <section className="border-b p-5 lg:p-6">
        <div className="flex items-center gap-2">
          <Blocks className="size-4 text-[var(--signal-violet)]" />
          <h2 className="text-base font-medium">Configured EVM chains</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Read-only chain profiles available to the bounded provider racer.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(chains ?? []).map((chain) => (
            <Card key={chain.key} className="rounded-md border bg-transparent shadow-none">
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div><p className="font-medium">{chain.name}</p><p className="mt-1 font-mono text-xs text-muted-foreground">chain {chain.chainId} · {chain.nativeSymbol}</p></div>
                <Badge variant="outline" className="text-[var(--signal-lime)]">{chain.runtime.replace('_', ' ').toUpperCase()}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-b p-5 lg:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Network className="size-4 text-[var(--signal-violet)]" />
              <h2 className="text-base font-medium">Read pipeline topology</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              The current live route from provider receipt to durable history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            {[
              'BASE WS',
              'CHAIN GUARD',
              'NORMALIZER',
              'JETSTREAM',
              'POSTGRES',
            ].map((node, index) => (
              <div key={node} className="contents">
                <span className="rounded-md border bg-secondary/30 px-3 py-2">
                  {node}
                </span>
                {index < 4 ? (
                  <span className="text-muted-foreground">→</span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="min-h-[420px]">
        <div className="flex items-center justify-between border-b p-5 lg:p-6">
          <div>
            <h2 className="text-base font-medium">Provider health and race results</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Redis reports live connections; PostgreSQL independently records
              which feed won each canonical block.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={isLoading}
          >
            <RefreshCw
              className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />{' '}
            Refresh
          </Button>
        </div>
        {error ? (
          <DataError message={error} onRetry={() => void refresh()} />
        ) : providers.length === 0 && !isLoading ? (
          <EmptyData
            title="No providers observed"
            detail="Provider rows appear after their first event is persisted."
          />
        ) : (
          <div className="overflow-x-auto p-3">
            <Table>
              <TableHeader>
                <TableRow className="border-dashed hover:bg-transparent">
                  <TableHead>Provider</TableHead>
                  <TableHead>Chain</TableHead>
                  <TableHead>Connection</TableHead>
                  <TableHead>Health score</TableHead>
                  <TableHead>WS round trip</TableHead>
                  <TableHead>Race history</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {providers.map((provider) => (
                  <TableRow
                    key={`${provider.providerId}-${provider.chainId}`}
                    className="border-dashed"
                  >
                    <TableCell>
                      <p className="font-medium">{provider.providerId}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        External read feed
                      </p>
                    </TableCell>
                    <TableCell>
                      {chainName(provider.chainId, provider.ecosystem)}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-2 text-sm ${provider.wsConnected && provider.status === 'healthy' ? 'text-[var(--signal-lime)]' : 'text-[var(--signal-amber)]'}`}
                      >
                        {provider.wsConnected && provider.status === 'healthy' ? (
                          <CheckCircle2 className="size-4" />
                        ) : (
                          <TriangleAlert className="size-4" />
                        )}
                        {provider.status === 'stale'
                          ? 'heartbeat stale'
                          : provider.wsConnected
                            ? provider.status
                            : 'disconnected'}
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {provider.status === 'stale'
                          ? 'ingestor heartbeat expired'
                          : `${formatAge(provider.observedAt)} · ${provider.failures} failures`}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono">
                      {provider.score} / 100
                    </TableCell>
                    <TableCell className="font-mono">
                      {provider.latencyEwmaMs > 0
                        ? `${Math.round(provider.latencyEwmaMs)} ms`
                        : 'measuring…'}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`text-sm ${provider.raceStatus === 'winning' ? 'text-[var(--signal-lime)]' : 'text-muted-foreground'}`}
                      >
                        {formatRaceStatus(provider.raceStatus)}
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {provider.eventsSeen} wins
                        {provider.lastSeenAt
                          ? ` · last ${formatAge(provider.lastSeenAt)}`
                          : ''}
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </>
  );
}

export function PropagationView() {
  const { data, source, error, isLoading, refresh } = usePolling<{
    schemaVersion: 1;
    asOf: string;
    signals: Array<{
      correlationKey: string;
      status: 'PROPAGATING' | 'SINGLE_ECOSYSTEM';
      ecosystems: string[];
      evidenceEventIds: string[];
    }>;
  } | null>('/api/v1/intelligence/propagation');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading propagation signals" detail="Reading the latest replay snapshot." />;
  if (!data || data.signals.length === 0) return <EmptyData title="No propagation snapshot yet" detail="Cross-ecosystem signals will appear after replay observations are materialized." />;
  return (
    <section className="border-b">
      <div className="flex items-center justify-between border-b p-5 lg:p-6">
        <div><p className="text-base font-medium">Propagation signals</p><p className="mt-1 text-sm text-muted-foreground">Cross-ecosystem correlation from the replay pipeline</p></div>
        <Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:propagation-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge>
      </div>
      <div className="grid gap-px bg-border md:grid-cols-2">
        {data.signals.map((signal) => (
          <Card key={signal.correlationKey} className="rounded-none border-0 py-0 shadow-none">
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{signal.correlationKey}</p><Badge variant="outline" className={signal.status === 'PROPAGATING' ? 'text-[var(--signal-lime)]' : 'text-muted-foreground'}>{signal.status}</Badge></div>
              <p className="mt-3 text-sm text-muted-foreground">{signal.ecosystems.join(' · ')}</p>
              <p className="mt-2 font-mono text-xs text-muted-foreground">{signal.evidenceEventIds.length} evidence events</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function LiquidityView() {
  const { data, source, error, isLoading, refresh } = usePolling<{
    schemaVersion: 1;
    asOf: string;
    opportunities: Array<{ activityKey: string; status: string; reason: string; evidenceEventIds: string[] }>;
    quality?: Array<{ activityKey: string; status: 'SUPPORTIVE' | 'NEUTRAL' | 'WITHDRAWAL'; score: number; netLiquidityDelta: string; evidenceEventIds: string[] }>;
  } | null>('/api/v1/intelligence/liquidity-opportunities');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading liquidity quality" detail="Reading the latest replay snapshot." />;
  if (!data) return <EmptyData title="No liquidity snapshot yet" detail="Liquidity quality appears after replay liquidity events are materialized." />;
  const quality = data.quality ?? [];
  if (!quality.length) return <EmptyData title="No quality scores yet" detail="The API is connected, but this snapshot predates quality scoring." />;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Liquidity quality</p><p className="mt-1 text-sm text-muted-foreground">Deterministic inflow and withdrawal pressure</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:liquidity-opportunity-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge></div><div className="grid gap-px bg-border md:grid-cols-2">{quality.map((item) => <Card key={item.activityKey} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{item.activityKey}</p><Badge variant="outline" className={item.status === 'SUPPORTIVE' ? 'text-[var(--signal-lime)]' : item.status === 'WITHDRAWAL' ? 'text-[var(--destructive)]' : 'text-muted-foreground'}>{item.status}</Badge></div><p className="mt-3 text-sm text-muted-foreground">Score {item.score} · Δ {item.netLiquidityDelta}</p><p className="mt-2 font-mono text-xs text-muted-foreground">{item.evidenceEventIds.length} evidence events</p></CardContent></Card>)}</div></section>;
}

export function SmartMoneyView() {
  const { data, source, error, isLoading, refresh } = usePolling<{ schemaVersion: 1; asOf: string; wallets: Array<{ wallet: string; score: number; winRateBps: number; realizedPnl: string; copyable: boolean; evidenceEventIds: string[] }>; cohorts?: Array<{ cohort: 'HIGH_CONVICTION' | 'WATCH' | 'REJECTED'; count: number }> } | null>('/api/v1/intelligence/wallets');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading wallet scores" detail="Reading the latest replay snapshot." />;
  if (!data || !data.wallets.length) return <EmptyData title="No wallet score snapshot yet" detail="Wallet scores appear after smart-money replay observations are materialized." />;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Smart-money scores</p><p className="mt-1 text-sm text-muted-foreground">Deterministic wallet performance and copyability</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:wallet-score-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge></div><div className="grid gap-px border-b bg-border sm:grid-cols-3">{(data.cohorts ?? []).map((cohort) => <div key={cohort.cohort} className="bg-card p-4"><p className="font-mono text-[10px] text-muted-foreground">{cohort.cohort.replace('_', ' ')}</p><p className="mt-2 font-mono text-xl">{cohort.count}</p></div>)}</div><div className="grid gap-px bg-border md:grid-cols-2">{data.wallets.map((wallet) => <Card key={wallet.wallet} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{wallet.wallet}</p><Badge variant="outline" className={wallet.copyable ? 'text-[var(--signal-lime)]' : 'text-muted-foreground'}>{wallet.copyable ? 'COPYABLE' : 'WATCH'}</Badge></div><p className="mt-3 text-sm text-muted-foreground">Score {wallet.score} · Win rate {(wallet.winRateBps / 100).toFixed(1)}%</p><p className="mt-2 font-mono text-xs text-muted-foreground">P&amp;L {wallet.realizedPnl} · {wallet.evidenceEventIds.length} evidence events</p></CardContent></Card>)}</div></section>;
}

export function GemView() {
  const { data, source, error, isLoading, refresh } = usePolling<{ schemaVersion: 1; asOf: string; tokenGems: Array<{ asset: string; score: number; stage: string; riskApproved: boolean }>; nftGems: Array<{ collection: string; score: number; stage: string; riskApproved: boolean }> } | null>('/api/v1/intelligence/gems');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading gem radar" detail="Reading the latest replay snapshot." />;
  if (!data) return <EmptyData title="No gem snapshot yet" detail="Gem rankings appear after token and NFT replay signals are materialized." />;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Gem radar</p><p className="mt-1 text-sm text-muted-foreground">Deterministic token and NFT candidate rankings</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:gem-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge></div><div className="grid gap-px bg-border md:grid-cols-2">{[...data.tokenGems.map((gem) => ({ name: gem.asset, kind: 'TOKEN', ...gem })), ...data.nftGems.map((gem) => ({ name: gem.collection, kind: 'NFT', ...gem }))].map((gem) => <Card key={`${gem.kind}:${gem.name}`} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{gem.name}</p><Badge variant="outline">{gem.kind}</Badge></div><p className="mt-3 text-sm text-muted-foreground">Score {gem.score} · {gem.stage}</p><p className="mt-2 text-xs text-muted-foreground">{gem.riskApproved ? 'Risk approved' : 'Risk rejected'}</p></CardContent></Card>)}</div></section>;
}

export function RotationView() {
  const { data, source, error, isLoading, refresh } = usePolling<{ schemaVersion: 1; asOf: string; rotations: Array<{ rotationId: string; wallet: string; fromToken: string; toToken: string; gapSeconds: number; ecosystem: string; chainId: string; venue: string; sellEventId: string; buyEventId: string }> } | null>('/api/v1/intelligence/rotations');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading wallet rotations" detail="Reading the latest replay rotation snapshot." />;
  if (!data || !data.rotations.length) return <EmptyData title="No wallet rotations yet" detail="Rotations appear when replay swaps include wallet attribution and token metadata." />;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Wallet rotations</p><p className="mt-1 text-sm text-muted-foreground">Evidence-backed sell → buy sequences</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:wallet-rotation-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge></div><div className="grid gap-px bg-border md:grid-cols-2">{data.rotations.map((rotation) => <Card key={rotation.rotationId} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{rotation.fromToken} → {rotation.toToken}</p><Badge variant="outline">{rotation.ecosystem}</Badge></div><p className="mt-3 text-sm text-muted-foreground">{rotation.wallet} · {rotation.gapSeconds}s gap · {rotation.venue}</p><p className="mt-2 font-mono text-xs text-muted-foreground">Evidence: {rotation.sellEventId}, {rotation.buyEventId}</p></CardContent></Card>)}</div></section>;
}

export function ResearchView() {
  const { data, source, error, isLoading, refresh } = usePolling<{
    schemaVersion: 1;
    asOf: string;
    theses: Array<{
      opportunityKey: string;
      trendScore: number;
      activityScore: number;
      liquidityScore: number;
      crossChainPropagation: boolean;
      evidenceEventIds: string[];
      thesis: string;
      catalysts: string[];
      risks: string[];
      confidence: number;
      model: string;
      generatedAt: string;
    }>;
  } | null>('/api/v1/intelligence/research');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading research thesis" detail="Reading the latest persisted AI research snapshot." />;
  if (!data || !data.theses.length) return <EmptyData title="No research thesis yet" detail="A thesis appears after the capped research layer persists a validated snapshot." />;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Research thesis</p><p className="mt-1 text-sm text-muted-foreground">Validated, evidence-backed opportunity research</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:research-snapshot' ? 'BACKEND DATA' : 'SNAPSHOT'}</Badge></div><div className="grid gap-px bg-border md:grid-cols-2">{data.theses.map((item) => <Card key={`${item.opportunityKey}:${item.generatedAt}`} className="rounded-none border-0 py-0 shadow-none md:col-span-2"><CardContent className="p-5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="font-mono text-sm">{item.opportunityKey}</p><div className="flex items-center gap-2"><Badge variant="outline" className="text-[var(--signal-lime)]">CONFIDENCE {item.confidence}</Badge><Badge variant="outline">{item.model}</Badge></div></div><p className="mt-4 text-sm leading-6">{item.thesis}</p><div className="mt-4 grid gap-4 sm:grid-cols-3"><div><p className="font-mono text-[10px] text-muted-foreground">SCORES</p><p className="mt-1 text-sm">Trend {item.trendScore} · Activity {item.activityScore} · Liquidity {item.liquidityScore}</p></div><div><p className="font-mono text-[10px] text-muted-foreground">CATALYSTS</p><p className="mt-1 text-sm text-muted-foreground">{item.catalysts.join(' · ') || 'None recorded'}</p></div><div><p className="font-mono text-[10px] text-muted-foreground">RISKS</p><p className="mt-1 text-sm text-muted-foreground">{item.risks.join(' · ') || 'None recorded'}</p></div></div><p className="mt-4 font-mono text-xs text-muted-foreground">{item.crossChainPropagation ? 'Cross-chain propagation observed' : 'Single-ecosystem evidence'} · {item.evidenceEventIds.length} evidence events · generated {formatAbsolute(item.generatedAt)}</p></CardContent></Card>)}</div></section>;
}

export function ExecutionAuditView() {
  const { data, source, error, isLoading, refresh } = usePolling<Record<string, unknown> | null>('/api/v1/execution/testnet/audit/latest');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading execution audit" detail="Reading the latest unsigned testnet plan." />;
  if (!data) return <EmptyData title="No execution audit yet" detail="Unsigned testnet plans will appear here after simulation." />;
  const plan = (data.plan ?? {}) as Record<string, unknown>;
  const status = String(data.status ?? (data.broadcasted ? 'BROADCAST' : 'UNSIGNED_PLAN'));
  const isConfirmed = status === 'CONFIRMED';
  const ecosystem = String(data.ecosystem ?? 'EVM');
  const chainId = String(data.chainId ?? plan.chainId ?? data.cluster ?? plan.cluster ?? 'unknown');
  const transactionHash = typeof data.transactionHash === 'string' ? data.transactionHash : null;
  const destination = String(plan.to ?? plan.destination ?? 'unknown');
  const selectedRoute = typeof (data.simulation as Record<string, unknown> | undefined)?.route === 'string' ? String((data.simulation as Record<string, unknown>).route) : null;
  const routeLabel = selectedRoute ?? String(data.route ?? 'unknown');
  const routeHealth = Array.isArray(data.routeHealth) ? data.routeHealth as Array<Record<string, unknown>> : [];
  const preflight = (data.preflight ?? {}) as Record<string, unknown>;
  const preflightStatus = typeof preflight.status === 'string' ? preflight.status : null;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Testnet execution audit</p><p className="mt-1 text-sm text-muted-foreground">{isConfirmed ? 'Confirmed testnet receipt from the execution audit' : 'Unsigned, non-broadcast transaction plan'}</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:testnet-execution-audit' ? 'BACKEND DATA' : 'AUDIT'}</Badge></div><div className="grid gap-px bg-border sm:grid-cols-3"><Card className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><p className="font-mono text-[10px] text-muted-foreground">ROUTE</p><p className="mt-2 text-sm">{routeLabel}{data.route && selectedRoute ? ` · ${String(data.route)}` : ''} · {ecosystem} {chainId}</p><p className="mt-4 font-mono text-[10px] text-muted-foreground">{transactionHash ? 'TRANSACTION HASH' : 'DESTINATION'}</p><p className="mt-2 break-all font-mono text-xs">{transactionHash ?? destination}</p>{routeHealth.length > 0 && <p className="mt-4 text-xs text-muted-foreground">{routeHealth.map((route) => `${String(route.route)} ${String(route.status)} · ${String(route.latencyMs)}ms`).join(' · ')}</p>}</CardContent></Card><Card className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><p className="font-mono text-[10px] text-muted-foreground">STATUS</p><p className={`mt-2 text-sm ${isConfirmed ? 'text-[var(--signal-lime)]' : 'text-muted-foreground'}`}>{isConfirmed ? 'Confirmed on testnet' : 'Unsigned plan · not broadcast'}</p><p className="mt-4 font-mono text-[10px] text-muted-foreground">SIGNED / BROADCAST</p><p className="mt-2 text-sm">{data.signed === true ? 'Yes' : 'No'} · {data.broadcasted === true ? 'Yes' : 'No'}</p></CardContent></Card><Card className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><p className="font-mono text-[10px] text-muted-foreground">{isConfirmed ? 'BLOCK / GAS USED' : ecosystem === 'SOLANA' ? 'PRIORITY FEE / COMPUTE' : 'BALANCE CHECK'}</p><p className="mt-2 break-all font-mono text-xs">{isConfirmed ? `${String(data.blockNumber ?? 'unknown')} · ${String(data.gasUsed ?? 'unknown')}` : ecosystem === 'SOLANA' ? `${String(plan.priorityFeeMicroLamports ?? '0')} μlamports · ${String(plan.computeUnitLimit ?? '0')} units` : `${String(data.balanceWei ?? 'unavailable')} wei`}</p><p className="mt-2 text-xs text-muted-foreground">{isConfirmed ? 'Persisted testnet receipt' : 'Read-only execution plan'}</p>{preflightStatus && ecosystem === 'EVM' && <><p className="mt-4 font-mono text-[10px] text-muted-foreground">FEE PREFLIGHT</p><p className={`mt-2 text-sm ${preflightStatus === 'APPROVED' ? 'text-[var(--signal-lime)]' : 'text-red-400'}`}>{preflightStatus} · {String(preflight.reason ?? 'unknown')}</p><p className="mt-1 text-xs text-muted-foreground">Max budget {String(preflight.maxFeeBudgetWei ?? 'n/a')} wei</p></>}</CardContent></Card></div></section>;
}

export function SystemHealthView() {
  const { data, source, error, isLoading, refresh } = usePolling<{
    service: string;
    status: string;
    mode: string;
    feedsEnabled: boolean;
    executionEnabled: false;
    paperSoak: { asOf: string; status: 'PASS' | 'FAIL'; cycles: number; operations: number; applied: number; rejected: number; recovered: number; liveSubmissionAttempted: false; chainSoak?: Array<{ chainId: string; cycles: number; operations: number; applied: number; rejected: number; maxDrawdown: string }> } | null;
  } | null>('/api/v1/system/health');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading system health" detail="Reading backend and paper-soak telemetry." />;
  if (!data) return <EmptyData title="No system health snapshot" detail="Run the paper-soak validator to publish health telemetry." />;
  const soak = data.paperSoak;
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">System health</p><p className="mt-1 text-sm text-muted-foreground">Backend runtime and persisted paper-safety telemetry</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:system-health-snapshot' ? 'BACKEND DATA' : 'HEALTH'}</Badge></div><div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4"><DataMetric label="API" value={data.status.toUpperCase()} detail={`${data.service} · ${data.mode}`} icon={Server} /><DataMetric label="Paper soak" value={soak?.status ?? 'PENDING'} detail={soak ? `${soak.cycles} cycles · ${soak.operations} operations` : 'No persisted run'} icon={Activity} /><DataMetric label="Recovery" value={String(soak?.recovered ?? 0)} detail={soak ? `${soak.rejected} unsafe operations rejected` : 'Waiting for telemetry'} icon={RefreshCw} /><DataMetric label="Live execution" value={data.executionEnabled ? 'ENABLED' : 'LOCKED'} detail={soak?.liveSubmissionAttempted ? 'Submission attempted' : 'No live submission attempted'} icon={ShieldCheck} /></div>{soak && <div className="p-5 text-xs text-muted-foreground lg:p-6"><span className="font-mono text-foreground">Last soak:</span> {formatAbsolute(soak.asOf)} · {soak.applied} applied · {soak.rejected} rejected · {soak.recovered} recovered</div>}{soak?.chainSoak && <div className="grid gap-px border-t bg-border sm:grid-cols-2">{soak.chainSoak.map((chain) => <Card key={chain.chainId} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><p className="font-mono text-[10px] text-muted-foreground">CHAIN {chain.chainId}</p><p className="mt-2 text-sm text-[var(--signal-lime)]">PASS · {chain.cycles} cycles</p><p className="mt-1 text-xs text-muted-foreground">{chain.applied} applied · {chain.rejected} rejected · max drawdown {chain.maxDrawdown}</p></CardContent></Card>)}</div>}</section>;
}

export function WalletsView() {
  const { data, source, error, isLoading, refresh } = usePolling<Array<{ walletId: string; chain: string; publicAddress: string; label: string; maxSpendPerTrade: string; secretRef: string; status: string }> | null>('/api/v1/wallets');
  if (error) return <DataError message={error} onRetry={refresh} />;
  if (isLoading && !data) return <EmptyData title="Loading wallets" detail="Reading the secure wallet registry." />;
  if (!data || !data.length) return <EmptyData title="No managed wallets" detail="Add a wallet through the encrypted vault workflow." />;
  const revoke = async (walletId: string) => { if (!window.confirm('Revoke this wallet metadata record? This does not export or delete any secret.')) return; await fetch(`${API_BASE_URL}/api/v1/wallets/${encodeURIComponent(walletId)}/revoke`, { method: 'POST' }); await refresh(); };
  return <section className="border-b"><div className="flex items-center justify-between border-b p-5 lg:p-6"><div><p className="text-base font-medium">Wallet manager</p><p className="mt-1 text-sm text-muted-foreground">Public metadata and vault references only</p></div><Badge variant="outline" className="font-mono text-[10px] text-[var(--signal-lime)]">{source === 'postgres:managed-wallets' ? 'BACKEND DATA' : 'REGISTRY'}</Badge></div><div className="grid gap-px bg-border md:grid-cols-2">{data.map((wallet) => <Card key={wallet.walletId} className="rounded-none border-0 py-0 shadow-none"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><p className="font-mono text-sm">{wallet.label}</p><Badge variant="outline" className={wallet.status === 'ACTIVE' ? 'text-[var(--signal-lime)]' : 'text-muted-foreground'}>{wallet.status}</Badge></div><p className="mt-3 text-sm text-muted-foreground">{wallet.chain} · cap {wallet.maxSpendPerTrade}</p><p className="mt-2 break-all font-mono text-xs text-muted-foreground">{wallet.publicAddress}</p><p className="mt-2 font-mono text-[10px] text-muted-foreground">{wallet.secretRef}</p>{wallet.status === 'ACTIVE' && <Button className="mt-4" variant="outline" size="sm" onClick={() => void revoke(wallet.walletId)}>Revoke wallet</Button>}</CardContent></Card>)}</div></section>;
}

function DataError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="m-5 rounded-md border border-[color:var(--signal-amber-dim)] bg-[var(--signal-amber-wash)] p-5 lg:m-6">
      <p className="flex items-center gap-2 text-sm font-medium text-[var(--signal-amber)]">
        <TriangleAlert className="size-4" /> Live API unavailable
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <Button className="mt-4" variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function EmptyData({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="grid min-h-72 place-items-center p-8 text-center">
      <div>
        <Database className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-4 text-base font-medium">{title}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {detail}
        </p>
      </div>
    </div>
  );
}

function chainName(chainId: string, ecosystem: 'EVM' | 'SOLANA') {
  if (chainId === '8453') return 'Base';
  if (chainId === '1') return 'Ethereum';
  if (ecosystem === 'SOLANA') return 'Solana';
  return `EVM ${chainId}`;
}

function formatAge(timestamp: string) {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(timestamp)) / 1_000),
  );
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function formatAbsolute(timestamp: string) {
  return new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}

function formatRaceStatus(status: ProviderActivity['raceStatus']) {
  if (status === 'no_recent_win') return 'no recent win';
  if (status === 'never_won') return 'connected · no wins yet';
  return status;
}
