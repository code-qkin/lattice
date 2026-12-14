'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Blocks,
  Bot,
  BrainCircuit,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Command,
  Database,
  Eye,
  Gauge,
  Gem,
  Hexagon,
  Home,
  Layers3,
  LockKeyhole,
  Network,
  OctagonAlert,
  Radio,
  Search,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  WalletCards,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  LiveFeedView,
  ProvidersView,
  PropagationView,
  LiquidityView,
  SmartMoneyView,
  GemView,
  RotationView,
  ResearchView,
  ExecutionAuditView,
  SystemHealthView,
  WalletsView,
  type EcosystemFilter,
} from '@/components/dashboard/real-data-views';

const navGroups = [
  {
    label: 'Command',
    items: [
      { id: 'overview', label: 'Overview', icon: Home },
      { id: 'live-feed', label: 'Live feed', icon: Radio },
      {
        id: 'opportunities',
        label: 'Opportunities',
        icon: Sparkles,
        count: '12',
      },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'trends', label: 'Trends', icon: TrendingUp },
      { id: 'gems', label: 'Gems', icon: Gem, count: '5' },
      { id: 'smart-money', label: 'Smart money', icon: WalletCards },
      { id: 'rotations', label: 'Rotations', icon: Network },
      { id: 'research', label: 'Research', icon: BrainCircuit },
      { id: 'propagation', label: 'Propagation', icon: Network },
      { id: 'liquidity', label: 'Liquidity', icon: Database },
    ],
  },
  {
    label: 'Trading',
    items: [
      { id: 'strategies', label: 'Strategies', icon: Bot },
      { id: 'execution', label: 'Execution', icon: Zap },
      { id: 'positions', label: 'Positions', icon: Layers3, count: '7' },
      { id: 'portfolio', label: 'Portfolio', icon: CircleDollarSign },
    ],
  },
  {
    label: 'Infrastructure',
    items: [
      { id: 'providers', label: 'Providers', icon: Server },
      { id: 'latency', label: 'Latency', icon: Gauge },
      { id: 'risk', label: 'Risk', icon: ShieldCheck },
      { id: 'system-health', label: 'System health', icon: Activity },
      { id: 'wallets', label: 'Wallets', icon: WalletCards },
    ],
  },
];

const eventData = [
  { time: '20:14', evm: 74, solana: 92 },
  { time: '20:15', evm: 86, solana: 108 },
  { time: '20:16', evm: 82, solana: 119 },
  { time: '20:17', evm: 96, solana: 132 },
  { time: '20:18', evm: 103, solana: 126 },
  { time: '20:19', evm: 116, solana: 149 },
  { time: '20:20', evm: 121, solana: 158 },
];

const latencyData = [
  { time: '20:14', p50: 42, p95: 91 },
  { time: '20:15', p50: 39, p95: 84 },
  { time: '20:16', p50: 44, p95: 97 },
  { time: '20:17', p50: 41, p95: 88 },
  { time: '20:18', p50: 47, p95: 105 },
  { time: '20:19', p50: 38, p95: 79 },
  { time: '20:20', p50: 36, p95: 76 },
];

const opportunities = [
  {
    asset: 'NOVA',
    chain: 'Base',
    type: 'Trend gem',
    score: 87,
    stage: 'Emerging',
    signal: '+31%',
  },
  {
    asset: 'drip.fun',
    chain: 'Solana',
    type: 'New pool',
    score: 82,
    stage: 'Discovered',
    signal: '+18%',
  },
  {
    asset: 'AZUKI',
    chain: 'Ethereum',
    type: 'NFT flow',
    score: 76,
    stage: 'Confirming',
    signal: '+12%',
  },
];

const executions = [
  {
    id: '7Wf…p91',
    action: 'BUY',
    asset: 'NOVA',
    route: 'Private relay',
    latency: '184 ms',
    status: 'Confirmed',
  },
  {
    id: '4mQ…x28',
    action: 'WATCH',
    asset: 'drip.fun',
    route: 'No execution',
    latency: '61 ms',
    status: 'Risk gated',
  },
  {
    id: '0x8…c44',
    action: 'SELL',
    asset: 'PEPE',
    route: 'MEV protected',
    latency: '227 ms',
    status: 'Confirmed',
  },
];

type ViewId =
  | 'overview'
  | 'live-feed'
  | 'opportunities'
  | 'trends'
  | 'gems'
  | 'smart-money'
  | 'rotations'
  | 'research'
  | 'propagation'
  | 'liquidity'
  | 'strategies'
  | 'execution'
  | 'positions'
  | 'portfolio'
  | 'providers'
  | 'latency'
  | 'risk'
  | 'system-health'
  | 'wallets'
  | 'settings';

type ModuleConfig = {
  title: string;
  subtitle: string;
  metrics: [string, string, string][];
  columns: string[];
  rows: string[][];
};

const moduleConfigs: Record<Exclude<ViewId, 'overview'>, ModuleConfig> = {
  'live-feed': {
    title: 'Live feed',
    subtitle: 'Canonical events arriving across every connected chain.',
    metrics: [
      ['Events / sec', '279', 'Across 9 chains'],
      ['Deduplicated', '4,812', '20.6% this window'],
      ['Fastest source', '22 ms', 'Yellowstone A'],
      ['Stream health', '99.98%', '12 of 13 nominal'],
    ],
    columns: ['Event', 'Chain', 'Source', 'First seen'],
    rows: [
      ['POOL_CREATED · NOVA/WETH', 'Base', 'Alchemy WS A', '18 ms ago'],
      ['SWAP · 314.2 SOL', 'Solana', 'Yellowstone A', '41 ms ago'],
      ['LIQUIDITY_ADDED · $1.4M', 'Arbitrum', 'QuickNode WS', '74 ms ago'],
      ['NFT_MINT · 0x8d…441', 'Ethereum', 'Chainstack WS', '112 ms ago'],
      ['SMART_WALLET_ACTION · BUY', 'Solana', 'Yellowstone B', '129 ms ago'],
    ],
  },
  opportunities: {
    title: 'Opportunities',
    subtitle:
      'Ranked actions that survived strategy and deterministic risk checks.',
    metrics: [
      ['Open', '12', '5 execution eligible'],
      ['Median score', '81', '+6 this session'],
      ['Researching', '04', 'Cold-path review'],
      ['Rejected', '38', 'Risk veto preserved'],
    ],
    columns: ['Opportunity', 'Chain', 'Score', 'Decision'],
    rows: [
      ['NOVA · Trend gem', 'Base', '87 / 100', 'Paper buy'],
      ['drip.fun · New pool', 'Solana', '82 / 100', 'Watch'],
      ['AZUKI · NFT flow', 'Ethereum', '76 / 100', 'Research'],
      ['PYTH/USDC · LP yield', 'Solana', '74 / 100', 'Watch'],
      ['AERO · Liquidity inflow', 'Base', '71 / 100', 'Ignore'],
    ],
  },
  trends: {
    title: 'Trend radar',
    subtitle:
      'Narratives ranked by velocity, acceleration, and capital confirmation.',
    metrics: [
      ['Emerging', '08', 'Prime hunting zone'],
      ['Building', '05', 'Cross-chain confirmed'],
      ['Crowded', '03', 'Entries restricted'],
      ['New today', '14', 'Across 6 ecosystems'],
    ],
    columns: ['Narrative', 'Stage', 'Acceleration', 'Chains'],
    rows: [
      ['AI agent payments', '2 · Building', '+2.8σ', 'Base · Solana'],
      ['Consumer prediction markets', '1 · Emerging', '+2.1σ', 'Solana'],
      ['Restaking middleware', '3 · Confirming', '+1.7σ', 'ETH · ARB'],
      ['Onchain creator coins', '2 · Building', '+1.5σ', 'Base'],
      ['Gaming liquidity', '5 · Crowded', '-0.4σ', 'RON · ETH'],
    ],
  },
  gems: {
    title: 'Gem radar',
    subtitle:
      'Early assets with strong trend alignment and defensible liquidity.',
    metrics: [
      ['Candidates', '46', '5 high conviction'],
      ['Early stage', '18', 'Before discovery'],
      ['Risk passed', '11', '24% of candidates'],
      ['Avg obscurity', '84', 'Lower is crowded'],
    ],
    columns: ['Asset', 'Ecosystem', 'Gem score', 'Stage'],
    rows: [
      ['NOVA', 'Base · Token', '87', 'Early'],
      ['drip.fun', 'Solana · Token', '82', 'Discovered'],
      ['MESH', 'Arbitrum · Protocol', '79', 'Early'],
      ['Chromatic', 'Ethereum · NFT', '76', 'Confirming'],
      ['TIDE', 'Solana · Token', '73', 'Early'],
    ],
  },
  'smart-money': {
    title: 'Smart money',
    subtitle: 'Wallet skill scored by repeatability, timing, and copyability.',
    metrics: [
      ['Tracked wallets', '1,284', '42 high quality'],
      ['Live cohorts', '09', '3 accumulating'],
      ['Median expectancy', '1.82', 'After fees'],
      ['New candidates', '17', 'Awaiting history'],
    ],
    columns: ['Wallet', 'Specialty', 'Score', 'Live action'],
    rows: [
      ['7Wf…p91', 'Solana launches', '94', 'Bought drip.fun'],
      ['0x19…a20', 'Base microcaps', '91', 'Bought NOVA'],
      ['5kD…22q', 'NFT mints', '88', 'Holding'],
      ['0x72…e18', 'LP rotation', '84', 'Exited AERO'],
      ['9pQ…c31', 'Narrative timing', '82', 'Watching MESH'],
    ],
  },
  rotations: {
    title: 'Wallet rotations',
    subtitle: 'Observed sell-to-buy routes with transaction evidence.',
    metrics: [
      ['Routes', '—', 'Replay-backed'],
      ['Window', '5 min', 'Configurable'],
      ['Evidence', 'Required', 'No inferred flows'],
      ['Mode', 'Read-only', 'Execution disabled'],
    ],
    columns: ['Route', 'Wallet', 'Gap', 'Evidence'],
    rows: [],
  },
  research: {
    title: 'Research queue',
    subtitle: 'Cold-path evidence gathering and structured thesis generation.',
    metrics: [
      ['Active theses', '04', '2 challenged'],
      ['Evidence items', '186', '28 added today'],
      ['Awaiting review', '07', 'Human checkpoint'],
      ['Model confidence', '78%', 'Calibrated score'],
    ],
    columns: ['Subject', 'Question', 'Progress', 'State'],
    rows: [
      ['NOVA', 'Why now?', '92%', 'Thesis ready'],
      ['drip.fun', 'Liquidity durability', '68%', 'Researching'],
      ['MESH', 'Developer activity', '54%', 'Collecting'],
      ['Chromatic', 'Wash-trade probability', '41%', 'Collecting'],
      ['PYTH/USDC', 'Yield sustainability', '88%', 'Challenge thesis'],
    ],
  },
  propagation: {
    title: 'Propagation',
    subtitle: 'Cross-ecosystem signals correlated from replay observations.',
    metrics: [['Status', 'Backend', 'Deterministic correlation'], ['Mode', 'Replay', 'Read only'], ['Execution', 'Off', 'No live capital'], ['Evidence', 'Audited', 'Event IDs retained']],
    columns: ['Signal', 'Ecosystems', 'Status', 'Evidence'],
    rows: [],
  },
  liquidity: { title: 'Liquidity', subtitle: 'Liquidity quality and opportunity evidence from replay.', metrics: [['Mode', 'Replay', 'Read only'], ['Quality', 'Deterministic', 'No model guesses'], ['Execution', 'Off', 'No live capital'], ['Evidence', 'Retained', 'Event IDs']], columns: [], rows: [] },
  strategies: {
    title: 'Strategies',
    subtitle: 'Versioned strategy lifecycle from research to guarded autonomy.',
    metrics: [
      ['Enabled', '06', 'Paper mode only'],
      ['In replay', '03', 'Evidence building'],
      ['Healthy', '05', '1 degraded'],
      ['Signals today', '214', '19 risk passed'],
    ],
    columns: ['Strategy', 'Version', 'Mode', 'Performance'],
    rows: [
      ['TrendGem', 'v0.4.2', 'Paper', '+4.8% · 32 trades'],
      ['SmartWalletCopy', 'v0.2.8', 'Replay', '+2.1% · 81 trades'],
      ['NewPair', 'v0.3.1', 'Paper', '-0.6% · 18 trades'],
      ['NFTMint', 'v0.1.6', 'Research', 'Insufficient sample'],
      ['LPYield', 'v0.2.0', 'Paper', '+1.4% · 9 positions'],
    ],
  },
  execution: {
    title: 'Execution',
    subtitle:
      'Submission routes, simulations, confirmations, and bounded costs.',
    metrics: [
      ['Submitted', '31', 'This session'],
      ['Confirmed', '29', '93.5% success'],
      ['Median inclusion', '1.2s', 'Across all chains'],
      ['Execution cost', '$42.18', 'Within policy'],
    ],
    columns: ['Intent', 'Route', 'Cost', 'Result'],
    rows: [
      ['BUY · NOVA', 'Private relay', '$3.84', 'Confirmed'],
      ['SELL · PEPE', 'MEV protected', '$6.11', 'Confirmed'],
      ['BUY · drip.fun', 'Jito', '0.0042 SOL', 'Simulated only'],
      ['MINT · Chromatic', 'Multi RPC', '$8.42', 'Policy rejected'],
      ['LP · PYTH/USDC', 'Normal RPC', '0.0008 SOL', 'Confirmed'],
    ],
  },
  positions: {
    title: 'Positions',
    subtitle: 'Open exposure with exits, invalidations, and live risk context.',
    metrics: [
      ['Open positions', '07', 'Across 4 chains'],
      ['Unrealized P&L', '+$2,104', '+8.4%'],
      ['At risk', '$24.8K', '31% of allocation'],
      ['Exits armed', '07', 'All positions covered'],
    ],
    columns: ['Position', 'Entry', 'P&L', 'Exit policy'],
    rows: [
      ['NOVA · Base', '$0.082', '+12.4%', 'Trailing 8%'],
      ['PYTH/USDC · Solana', '$8,200 LP', '+2.8%', 'TVL invalidation'],
      ['AZUKI #8812', '5.2 ETH', '-1.4%', 'Floor -8%'],
      ['AERO · Base', '$0.71', '+6.2%', 'TP level 1'],
      ['MESH · Arbitrum', '$0.044', '+4.1%', 'Time exit 18h'],
    ],
  },
  portfolio: {
    title: 'Portfolio',
    subtitle: 'Capital, exposure, correlation, costs, and realized outcomes.',
    metrics: [
      ['Net value', '$81,284', '+1.6% today'],
      ['Available', '$56.4K', '69% unallocated'],
      ['Realized P&L', '+$4,921', 'Since paper start'],
      ['Max drawdown', '-3.8%', 'Within policy'],
    ],
    columns: ['Exposure', 'Value', 'Allocation', 'Daily P&L'],
    rows: [
      ['Solana', '$11,200', '13.8%', '+$682'],
      ['Base', '$8,740', '10.8%', '+$491'],
      ['Ethereum', '$3,910', '4.8%', '-$84'],
      ['Arbitrum', '$950', '1.2%', '+$121'],
      ['Reserved capital', '$56,484', '69.4%', '—'],
    ],
  },
  providers: {
    title: 'Provider health',
    subtitle: 'Read and execution providers scored independently in real time.',
    metrics: [
      ['Healthy', '12 / 13', 'One degraded'],
      ['Fastest EVM', '41 ms', 'Base WS primary'],
      ['Fastest Solana', '22 ms', 'Yellowstone A'],
      ['Failover events', '03', 'No missed events'],
    ],
    columns: ['Provider', 'Role', 'Latency', 'Health'],
    rows: [
      ['Yellowstone A', 'Solana stream', '22 ms', 'Nominal'],
      ['Alchemy WS A', 'EVM read', '41 ms', 'Nominal'],
      ['QuickNode private', 'EVM execution', '58 ms', 'Nominal'],
      ['Jito Frankfurt', 'Solana execution', '72 ms', 'Nominal'],
      ['Public Solana RPC', 'Fallback', '312 ms', 'Degraded'],
    ],
  },
  latency: {
    title: 'Latency',
    subtitle:
      'Every stage measured from provider receipt through confirmation.',
    metrics: [
      ['Data p50', '36 ms', '-4 ms'],
      ['Decision p95', '76 ms', '-22 ms'],
      ['Signing p50', '8 ms', 'Remote dev signer'],
      ['End-to-end p95', '184 ms', 'Paper execution'],
    ],
    columns: ['Stage', 'p50', 'p95', 'Target'],
    rows: [
      ['Provider → normalized', '36 ms', '74 ms', '< 100 ms'],
      ['Normalized → strategy', '8 ms', '17 ms', '< 25 ms'],
      ['Risk decision', '11 ms', '26 ms', '< 40 ms'],
      ['Signing', '8 ms', '14 ms', '< 25 ms'],
      ['Broadcast → inclusion', '812 ms', '1.8 s', '< 2.5 s'],
    ],
  },
  risk: {
    title: 'Risk control',
    subtitle: 'Deterministic vetoes and portfolio-wide exposure limits.',
    metrics: [
      ['Risk state', 'Nominal', 'No limit breached'],
      ['Vetoes today', '38', 'Capital preserved'],
      ['Daily loss used', '16%', '$820 of $5K'],
      ['Kill switch', 'Armed', 'Ready, not active'],
    ],
    columns: ['Policy', 'Used', 'Limit', 'State'],
    rows: [
      ['Max daily loss', '$820', '$5,000', 'Nominal'],
      ['Max chain exposure · SOL', '$11.2K', '$30K', 'Nominal'],
      ['Max asset exposure · NOVA', '$4.8K', '$8K', 'Watch'],
      ['Max priority fee', '0.0018 SOL', '0.005 SOL', 'Nominal'],
      ['Max transaction value', '$4.8K', '$10K', 'Nominal'],
    ],
  },
  'system-health': {
    title: 'System health',
    subtitle: 'Service status, queue depth, storage, and operational alerts.',
    metrics: [
      ['Services', '18 / 18', 'All responding'],
      ['Queue depth', '128', 'Draining normally'],
      ['Database', '14 ms', 'Primary healthy'],
      ['Open alerts', '01', 'Low severity'],
    ],
    columns: ['Component', 'Status', 'Load', 'Last heartbeat'],
    rows: [
      ['EVM stream worker', 'Healthy', '42%', '2 sec ago'],
      ['Solana stream worker', 'Healthy', '58%', '1 sec ago'],
      ['Intelligence worker', 'Healthy', '36%', '3 sec ago'],
      ['Execution worker', 'Healthy', '12%', '1 sec ago'],
      ['Replay worker', 'Idle', '0%', '8 sec ago'],
    ],
  },
  wallets: {
    title: 'Wallets',
    subtitle: 'Encrypted-vault wallet metadata and testnet controls.',
    metrics: [
      ['Storage', 'Encrypted', 'Secrets remain in the local vault'],
      ['Networks', 'EVM · SOL', 'Public metadata only'],
      ['Execution', 'Testnet', 'Live capital locked'],
      ['Export', 'Disabled', 'No plaintext key exports'],
    ],
    columns: ['Wallet', 'Chain', 'Spend cap', 'State'],
    rows: [],
  },
  settings: {
    title: 'Settings',
    subtitle: 'Operator preferences and mock environment configuration.',
    metrics: [
      ['Environment', 'Local', 'Mock providers'],
      ['Default mode', 'Paper', 'No live capital'],
      ['Chains enabled', '09', 'Config driven'],
      ['Audit retention', '90 days', 'Local policy'],
    ],
    columns: ['Setting', 'Current value', 'Scope', 'State'],
    rows: [
      ['Default ecosystem', 'All chains', 'Operator', 'Saved'],
      ['Alert threshold', 'Risk score > 70', 'Workspace', 'Saved'],
      ['Decision retention', '90 days', 'Workspace', 'Saved'],
      ['Execution mode', 'Paper only', 'Global', 'Locked'],
      ['Theme', 'Midnight terminal', 'Operator', 'Saved'],
    ],
  },
};

function StatusDot({ tone = 'lime' }: { tone?: 'lime' | 'amber' | 'red' }) {
  const color = {
    lime: 'bg-[var(--signal-lime)] shadow-[0_0_12px_var(--signal-lime)]',
    amber: 'bg-[var(--signal-amber)] shadow-[0_0_12px_var(--signal-amber)]',
    red: 'bg-[var(--destructive)] shadow-[0_0_12px_var(--destructive)]',
  }[tone];
  return <span className={`inline-block size-1.5 rounded-full ${color}`} />;
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  trend,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
  trend?: 'up' | 'down';
}) {
  return (
    <Card className="metric-card rounded-none border-0 border-r border-b bg-transparent py-0 shadow-none last:border-r-0">
      <CardContent className="p-5 lg:p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="grid size-8 place-items-center rounded-md border bg-secondary/40 text-muted-foreground">
            <Icon className="size-4" />
          </span>
        </div>
        <div className="mt-6">
          <p className="font-mono text-2xl font-medium tracking-[-0.05em] text-foreground lg:text-3xl">
            {value}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            {trend === 'up' && (
              <ArrowUpRight className="size-3 text-[var(--signal-lime)]" />
            )}
            {trend === 'down' && (
              <ArrowDownRight className="size-3 text-[var(--signal-lime)]" />
            )}
            {detail}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function AppSidebar({
  activeView,
  onNavigate,
}: {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
}) {
  const { setOpenMobile } = useSidebar();

  const navigate = (view: ViewId) => {
    onNavigate(view);
    setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-3">
        <div className="flex h-10 items-center gap-3 px-1">
          <div className="relative grid size-8 shrink-0 place-items-center rounded-md bg-[var(--signal-lime)] text-black">
            <Hexagon className="size-4" fill="currentColor" />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full border-2 border-sidebar bg-white" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-semibold tracking-tight">
              Lattice
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              MULTICHAIN OS
            </p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="py-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="font-mono text-[10px] uppercase tracking-[0.16em]">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      tooltip={item.label}
                      isActive={item.id === activeView}
                      onClick={() => navigate(item.id as ViewId)}
                      className="h-9 rounded-md text-[13px] data-active:bg-[var(--signal-lime)] data-active:text-black data-active:hover:bg-[var(--signal-lime)] data-active:hover:text-black"
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {item.count && (
                      <SidebarMenuBadge className="font-mono text-[10px]">
                        {item.count}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Settings"
              isActive={activeView === 'settings'}
              onClick={() => navigate('settings')}
              className="data-active:bg-[var(--signal-lime)] data-active:text-black data-active:hover:bg-[var(--signal-lime)] data-active:hover:text-black"
            >
              <Settings />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="mt-1 flex items-center gap-2 rounded-md border border-[color:var(--signal-lime-dim)] bg-[var(--signal-lime-wash)] p-2 group-data-[collapsible=icon]:justify-center">
          <StatusDot />
          <span className="text-xs text-[var(--signal-lime)] group-data-[collapsible=icon]:hidden">
            All systems nominal
          </span>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function DecisionSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full border-l bg-popover p-0 sm:max-w-[520px]">
        <SheetHeader className="border-b p-6">
          <div className="mb-4 flex items-center justify-between pr-8">
            <Badge className="border-[color:var(--signal-lime-dim)] bg-[var(--signal-lime-wash)] text-[var(--signal-lime)]">
              EXECUTED
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              OPP-2049
            </span>
          </div>
          <SheetTitle className="text-xl">
            Why did the system buy NOVA?
          </SheetTitle>
          <SheetDescription>
            Decision trace captured at execution time · Base · 20:19:42 UTC
          </SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto p-6">
          <div className="mb-7 flex items-center justify-between border-b pb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                Opportunity score
              </p>
              <p className="mt-2 font-mono text-4xl tracking-[-0.06em]">
                87<span className="text-lg text-muted-foreground">/100</span>
              </p>
            </div>
            <div className="grid size-16 place-items-center rounded-full border-2 border-[var(--signal-violet)] bg-[var(--signal-violet-wash)] font-mono text-sm text-[var(--signal-violet)]">
              PASS
            </div>
          </div>
          <div className="space-y-6">
            <section>
              <p className="mb-3 flex items-center gap-2 text-sm font-medium">
                <Sparkles className="size-4 text-[var(--signal-violet)]" />{' '}
                Evidence
              </p>
              <div className="space-y-2.5">
                {[
                  ['Narrative acceleration', '+2.8σ above 14-day baseline'],
                  ['Smart wallet cohort', '7 high-quality wallets entered'],
                  ['Liquidity quality', '$1.42M locked · 96/100'],
                  ['Holder acceleration', '+31% in 42 minutes'],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 border-b border-dashed py-2 text-sm"
                  >
                    <span className="text-muted-foreground">{label}</span>
                    <span className="text-right font-mono text-xs">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <p className="mb-3 flex items-center gap-2 text-sm font-medium">
                <ShieldCheck className="size-4 text-[var(--signal-lime)]" />{' '}
                Risk gates
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  'Contract pass',
                  'Deployer pass',
                  'Concentration pass',
                  'Liquidity pass',
                ].map((gate) => (
                  <div
                    key={gate}
                    className="flex items-center gap-2 rounded-md border bg-secondary/30 p-3 text-xs"
                  >
                    <StatusDot /> {gate}
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-md border border-[color:var(--signal-amber-dim)] bg-[var(--signal-amber-wash)] p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-[var(--signal-amber)]">
                <OctagonAlert className="size-4" /> Invalidation
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Exit if liquidity drops below $780K, smart-wallet cohort
                reverses, or the narrative returns to Emerging stage 1.
              </p>
            </section>
            <section>
              <p className="mb-3 text-sm font-medium">Execution path</p>
              <div className="flex items-center gap-2 overflow-hidden font-mono text-[11px] text-muted-foreground">
                {['Signal', 'Risk', 'Intent', 'Relay', 'Confirmed'].map(
                  (step, index) => (
                    <div key={step} className="contents">
                      <span
                        className={
                          index === 4 ? 'text-[var(--signal-lime)]' : ''
                        }
                      >
                        {step}
                      </span>
                      {index < 4 && (
                        <ChevronRight className="size-3 shrink-0" />
                      )}
                    </div>
                  ),
                )}
              </div>
            </section>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ModuleView({
  config,
  viewId,
}: {
  config: ModuleConfig;
  viewId: ViewId;
}) {
  const metricIcons = [Activity, Sparkles, ShieldCheck, Gauge];
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [strategyReport, setStrategyReport] = useState<{ strategyId: string; strategyVersion: number; mode: string; gate: string; endEquity: string; netChange: string; roiBps: number; maxDrawdown: string; profitableSteps: number; losingSteps: number; winRateBps: number; liveExecution: boolean } | null>(null);
  const [strategyOutcomes, setStrategyOutcomes] = useState<Array<{ asOf: string; strategyId?: string; strategyVersion?: number; gate?: string; netChange: string; maxDrawdown: string; profitableSteps: number; losingSteps: number }>>([]);
  const [strategyBreakdown, setStrategyBreakdown] = useState<Array<{ strategyId: string; runs: number; totalNetChange: string; best: number; worst: number; winRateBps: number }>>([]);
  const [portfolioAnalytics, setPortfolioAnalytics] = useState<{ cash: string; openPositions: number; totalUnits: string; largestPosition: { market: string; quantity: string } | null; tradeCount: number; appliedTrades: number; rejectedTrades: number } | null>(null);
  useEffect(() => {
    if (viewId !== 'strategies') return;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
    const controller = new AbortController();
    void fetch(`${apiBase}/api/v1/paper/strategy-report`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: typeof strategyReport }> : null)
      .then((payload) => setStrategyReport(payload?.data ?? null))
      .catch(() => undefined);
    void fetch(`${apiBase}/api/v1/paper/strategy-outcomes`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: typeof strategyOutcomes }> : null)
      .then((payload) => setStrategyOutcomes(payload?.data ?? []))
      .catch(() => undefined);
    void fetch(`${apiBase}/api/v1/paper/strategy-breakdown`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: typeof strategyBreakdown }> : null)
      .then((payload) => setStrategyBreakdown(payload?.data ?? []))
      .catch(() => undefined);
    void fetch(`${apiBase}/api/v1/paper/portfolio-analytics`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: typeof portfolioAnalytics }> : null)
      .then((payload) => setPortfolioAnalytics(payload?.data ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [viewId]);
  const moduleMetrics = portfolioAnalytics && viewId === 'portfolio'
    ? [['Cash', portfolioAnalytics.cash, 'Paper wallet'], ['Open positions', String(portfolioAnalytics.openPositions), `${portfolioAnalytics.totalUnits} total units`], ['Trades', String(portfolioAnalytics.tradeCount), `${portfolioAnalytics.appliedTrades} applied · ${portfolioAnalytics.rejectedTrades} rejected`], ['Concentration', portfolioAnalytics.largestPosition?.market ?? 'None', portfolioAnalytics.largestPosition ? `${portfolioAnalytics.largestPosition.quantity} units` : 'No open exposure']] as [string, string, string][]
    : strategyReport && viewId === 'strategies'
    ? [['Strategy', strategyReport.strategyId, `v${strategyReport.strategyVersion}`], ['Mode', strategyReport.mode, strategyReport.liveExecution ? 'Live enabled' : 'Live locked'], ['Gate', strategyReport.gate, `${strategyReport.profitableSteps} profitable · ${strategyReport.losingSteps} losing`], ['ROI', `${strategyReport.roiBps} bps`, `Win rate ${strategyReport.winRateBps / 100}%`]] as [string, string, string][]
    : config.metrics;
  const moduleRows = portfolioAnalytics && viewId === 'portfolio'
    ? [[portfolioAnalytics.largestPosition?.market ?? 'No open position', portfolioAnalytics.largestPosition?.quantity ?? '0', 'Paper', `${portfolioAnalytics.cash} cash · ${portfolioAnalytics.appliedTrades} applied`]]
    : strategyBreakdown.length > 0 && viewId === 'strategies'
    ? strategyBreakdown.map((outcome) => [outcome.strategyId, `${outcome.runs} run${outcome.runs === 1 ? '' : 's'}`, 'Paper', `${outcome.totalNetChange} net · ${outcome.winRateBps / 100}% win`])
    : strategyOutcomes.length > 0 && viewId === 'strategies'
    ? strategyOutcomes.slice(0, 5).map((outcome) => [outcome.strategyId ?? 'paper-run', `v${outcome.strategyVersion ?? 1}`, outcome.gate === 'PASS' ? 'Paper · PASS' : 'Paper', `${outcome.netChange} net · ${outcome.maxDrawdown} drawdown`])
    : strategyReport && viewId === 'strategies'
      ? [[strategyReport.strategyId, `v${strategyReport.strategyVersion}`, strategyReport.mode, `${strategyReport.netChange} net · ${strategyReport.maxDrawdown} drawdown`]]
    : config.rows;
  const presentation = [
    'opportunities',
    'gems',
    'strategies',
    'positions',
  ].includes(viewId)
    ? 'cards'
    : ['trends', 'smart-money', 'research'].includes(viewId)
      ? 'timeline'
      : 'ledger';
  const visibleRows = attentionOnly
    ? moduleRows.filter((row) =>
        row.some((cell) =>
          /degraded|reject|watch|idle|ignore|collecting|crowded/i.test(cell),
        ),
      )
    : config.rows;

  return (
    <>
      <section className="grid border-b sm:grid-cols-2 xl:grid-cols-4">
        {moduleMetrics.map(([label, value, detail], index) => (
          <MetricCard
            key={label}
            label={label}
            value={value}
            detail={detail}
            icon={metricIcons[index]}
          />
        ))}
      </section>
      <section className="grid min-h-[520px] xl:grid-cols-[1fr_330px]">
        <div className="border-b xl:border-b-0 xl:border-r">
          <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between lg:p-6">
            <div>
              <h2 className="text-base font-medium">
                {presentation === 'cards'
                  ? 'Candidate board'
                  : presentation === 'timeline'
                    ? 'Signal progression'
                    : 'Operational ledger'}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Preview data shaped to the future typed API contract.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant={attentionOnly ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAttentionOnly((active) => !active)}
              >
                <SlidersHorizontal className="size-3.5" /> Filters
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRefreshCount((count) => count + 1)}
              >
                <Activity className="size-3.5" />{' '}
                {refreshCount ? 'Refreshed' : 'Refresh'}
              </Button>
            </div>
          </div>
          {presentation === 'cards' ? (
            <div className="grid gap-3 p-4 md:grid-cols-2 lg:p-6">
              {visibleRows.map((row, rowIndex) => (
                <article
                  key={row.join('-')}
                  className="rounded-md border bg-secondary/20 p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-base font-medium">{row[0]}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {row[1]}
                      </p>
                    </div>
                    <span className="grid size-8 place-items-center rounded-full border font-mono text-xs text-[var(--signal-violet)]">
                      {String(rowIndex + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-2">
                    <div className="rounded-md border bg-background/50 p-3">
                      <p className="text-xs text-muted-foreground">
                        {config.columns[2]}
                      </p>
                      <p className="mt-2 font-mono text-sm">{row[2]}</p>
                    </div>
                    <div className="rounded-md border bg-background/50 p-3">
                      <p className="text-xs text-muted-foreground">
                        {config.columns[3]}
                      </p>
                      <p className="mt-2 flex items-center gap-2 text-sm">
                        <StatusDot />
                        {row[3]}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : presentation === 'timeline' ? (
            <div className="p-5 lg:p-6">
              {visibleRows.map((row, index) => (
                <article
                  key={row.join('-')}
                  className="relative grid gap-3 border-l border-dashed pb-7 pl-7 last:pb-0 sm:grid-cols-[1fr_160px]"
                >
                  <span className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-background bg-[var(--signal-violet)]" />
                  <div>
                    <p className="text-base font-medium">{row[0]}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {row[1]}
                    </p>
                    <p className="mt-3 font-mono text-xs text-[var(--signal-lime)]">
                      {row[2]}
                    </p>
                  </div>
                  <div className="rounded-md border bg-secondary/20 p-3 sm:text-right">
                    <p className="text-xs text-muted-foreground">
                      Checkpoint {index + 1}
                    </p>
                    <p className="mt-2 text-sm">{row[3]}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto p-3">
              <Table>
                <TableHeader>
                  <TableRow className="border-dashed hover:bg-transparent">
                    {config.columns.map((column) => (
                      <TableHead key={column}>{column}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRows.map((row) => (
                    <TableRow key={row.join('-')} className="border-dashed">
                      {row.map((cell, index) => (
                        <TableCell
                          key={`${cell}-${index}`}
                          className={
                            index === 0
                              ? 'font-medium'
                              : 'text-muted-foreground'
                          }
                        >
                          {index === row.length - 1 ? (
                            <span className="flex items-center gap-2 text-xs text-foreground">
                              <StatusDot
                                tone={
                                  /degraded|reject|watch|idle|ignore|collecting/i.test(
                                    cell,
                                  )
                                    ? 'amber'
                                    : 'lime'
                                }
                              />
                              {cell}
                            </span>
                          ) : (
                            cell
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {visibleRows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={config.columns.length}
                        className="h-32 text-center text-muted-foreground"
                      >
                        No attention items in this view.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
        <aside className="p-5 lg:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium">Operator context</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Current workspace state
              </p>
            </div>
            <ShieldCheck className="size-5 text-[var(--signal-lime)]" />
          </div>
          <div className="space-y-2">
            {[
              ['Mode', 'Research'],
              ['Ecosystem', 'All chains'],
              ['Policy state', 'Nominal'],
              ['Last refresh', refreshCount ? 'Just now' : '12 sec ago'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-md border bg-secondary/20 p-3 text-sm"
              >
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono text-xs">{value}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-md border border-[color:var(--signal-violet-dim)] bg-[var(--signal-violet-wash)] p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-[var(--signal-violet)]">
              <BrainCircuit className="size-4" /> Build status
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              This module is a preview backed by fixtures. Event feed and
              Providers are the current read-only backend surfaces.
            </p>
          </div>
        </aside>
      </section>
    </>
  );
}

function SearchSheet({
  open,
  onOpenChange,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (view: ViewId) => void;
}) {
  const results: [string, string, ViewId][] = [
    ['NOVA', 'Asset · Base', 'opportunities'],
    ['7Wf…p91', 'Smart wallet · Solana', 'smart-money'],
    ['Provider health', 'Infrastructure', 'providers'],
    ['Execution intent OPP-2049', 'Decision trace', 'execution'],
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="top"
        className="mx-auto max-h-[80vh] w-full max-w-2xl border-x border-b p-0"
      >
        <SheetHeader className="border-b p-5">
          <SheetTitle>Search Lattice</SheetTitle>
          <SheetDescription>
            Jump to assets, wallets, infrastructure, and decisions.
          </SheetDescription>
          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search assets, wallets, transactions…"
              className="pl-9"
            />
          </div>
        </SheetHeader>
        <div className="p-3">
          {results.map(([label, detail, view]) => (
            <Button
              key={label}
              variant="ghost"
              className="h-auto w-full justify-start gap-3 px-3 py-3 text-left"
              onClick={() => {
                onNavigate(view);
                onOpenChange(false);
              }}
            >
              <Search className="size-4 text-muted-foreground" />
              <span>
                <span className="block text-sm">{label}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {detail}
                </span>
              </span>
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </Button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function NotificationsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="p-0 sm:max-w-sm">
        <SheetHeader className="border-b p-5">
          <SheetTitle>Notifications</SheetTitle>
          <SheetDescription>
            Operational changes that need attention.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-2 p-4">
          {[
            [
              'Provider degraded',
              'Solana RPC fallback reached 312 ms.',
              'amber',
            ],
            [
              'Opportunity passed',
              'NOVA scored 87 and passed all risk gates.',
              'lime',
            ],
            [
              'Replay complete',
              'TrendGem v0.4.2 completed 30-day replay.',
              'lime',
            ],
          ].map(([title, detail, tone]) => (
            <div key={title} className="rounded-md border p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <StatusDot tone={tone as 'lime' | 'amber'} />
                {title}
              </p>
              <p className="mt-2 text-sm leading-5 text-muted-foreground">
                {detail}
              </p>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function HomePage() {
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [ecosystem, setEcosystem] = useState<EcosystemFilter>('ALL');
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [timeWindow, setTimeWindow] = useState<
    '15 min' | '1 hour' | '24 hours'
  >('15 min');
  const [paperPerformance, setPaperPerformance] = useState<{
    endEquity: string;
    netChange: string;
    maxDrawdown: string;
  } | null>(null);
  const [portfolioSummary, setPortfolioSummary] = useState<{ totalNetChange: string; averageNetChange: string; peakDrawdown: string; runs: number } | null>(null);
  const [rankedOpportunities, setRankedOpportunities] = useState<typeof opportunities | null>(null);
  const mode = 'RESEARCH' as const;

  useEffect(() => {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
    const controller = new AbortController();
    void fetch(`${apiBase}/api/v1/paper/performance`, { cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() as Promise<{ data?: { endEquity?: string; netChange?: string; maxDrawdown?: string; equity?: string; netPnl?: string } | null }> : null))
      .then((payload) => {
        const data = payload?.data;
        if (data && (data.endEquity ?? data.equity) && (data.netChange ?? data.netPnl)) {
          setPaperPerformance({
            endEquity: data.endEquity ?? data.equity!,
            netChange: data.netChange ?? data.netPnl!,
            maxDrawdown: data.maxDrawdown ?? '—',
          });
        }
      })
      .catch(() => undefined);
    void fetch(`${apiBase}/api/v1/paper/portfolio-summary`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: typeof portfolioSummary }> : null)
      .then((payload) => setPortfolioSummary(payload?.data ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
    const controller = new AbortController();
    void fetch(`${apiBase}/api/v1/intelligence/opportunities`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ data?: { opportunities?: Array<{ activityKey: string; status: string; score: number }> } | null }> : null)
      .then((payload) => {
        const rows = payload?.data?.opportunities?.filter((item) => item.status === 'CANDIDATE').slice(0, 3).map((item) => {
          const [chain, ...assetParts] = item.activityKey.split(':');
          return { asset: assetParts.join(':') || item.activityKey, chain: chain || 'Unknown', type: 'Activity opportunity', score: item.score, stage: 'Candidate', signal: 'Backend ranked' };
        });
        if (rows?.length) setRankedOpportunities(rows);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const activeConfig =
    activeView === 'overview' ? null : moduleConfigs[activeView];
  const cycleTimeWindow = () => {
    setTimeWindow((current) =>
      current === '15 min'
        ? '1 hour'
        : current === '1 hour'
          ? '24 hours'
          : '15 min',
    );
  };
  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen>
        <AppSidebar activeView={activeView} onNavigate={setActiveView} />
        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
            <SidebarTrigger className="-ml-1" />
            <div className="relative hidden max-w-md flex-1 lg:block">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <button
                onClick={() => setSearchOpen(true)}
                className="flex h-9 w-full items-center rounded-md border bg-secondary/30 pl-9 pr-3 text-left text-sm text-muted-foreground transition hover:bg-secondary/60"
              >
                Search assets, wallets, transactions…
                <span className="ml-auto flex items-center gap-1 rounded border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                  <Command className="size-2.5" />K
                </span>
              </button>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center gap-1 rounded-md border bg-secondary/20 p-1 sm:flex">
                {(['ALL', 'EVM', 'SOL'] as const).map((item) => (
                  <Button
                    key={item}
                    variant="ghost"
                    size="sm"
                    onClick={() => setEcosystem(item)}
                    className={`h-7 px-2.5 font-mono text-[11px] ${ecosystem === item ? 'bg-accent text-foreground shadow-sm' : 'text-muted-foreground'}`}
                  >
                    {item}
                  </Button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled
                className="hidden h-9 gap-2 border-[color:var(--signal-violet-dim)] bg-[var(--signal-violet-wash)] text-[var(--signal-violet)] opacity-100 sm:flex"
              >
                <Eye className="size-3.5" /> {mode} MODE
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen(true)}
              >
                <Bell className="size-4" />
              </Button>
              <div className="grid size-8 place-items-center rounded-full border bg-secondary font-mono text-xs">
                OP
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1">
            <div className="flex flex-col gap-5 border-b px-4 py-5 md:flex-row md:items-end md:justify-between md:px-6 lg:px-8">
              <div>
                <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  <StatusDot /> M8 paper validation passed · Live execution
                  locked
                </div>
                <h1 className="text-3xl font-medium tracking-[-0.045em] md:text-4xl">
                  {activeConfig?.title ?? 'Command overview'}
                </h1>
                {activeConfig && (
                  <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    {activeConfig.subtitle}
                  </p>
                )}
                <Badge
                  variant="outline"
                  className={`mt-3 font-mono text-[10px] ${['live-feed', 'providers', 'propagation', 'liquidity', 'smart-money', 'gems', 'rotations', 'research', 'execution', 'wallets', 'system-health'].includes(activeView) ? 'border-[color:var(--signal-lime-dim)] text-[var(--signal-lime)]' : 'border-[color:var(--signal-amber-dim)] text-[var(--signal-amber)]'}`}
                >
                  {['live-feed', 'providers', 'propagation', 'liquidity', 'smart-money', 'gems', 'rotations', 'research', 'execution', 'wallets', 'system-health'].includes(activeView)
                    ? 'BACKEND DATA'
                    : 'PREVIEW DATA'}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={cycleTimeWindow}
                >
                  <Clock3 className="size-3.5" /> Last {timeWindow}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => setActiveView('settings')}
                >
                  <SlidersHorizontal className="size-3.5" /> Configure
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-9"
                  disabled
                >
                  <LockKeyhole className="size-3.5" /> Execution unavailable
                </Button>
              </div>
            </div>

            {activeView === 'overview' ? (
              <>
                <section className="grid border-b sm:grid-cols-2 xl:grid-cols-4">
                  <MetricCard
                    label="Events processed"
                    value="18,492"
                    detail="+14.2% vs prior window"
                    icon={Blocks}
                    trend="up"
                  />
                  <MetricCard
                    label="Opportunities"
                    value="12"
                    detail="5 passed deterministic risk"
                    icon={Sparkles}
                  />
                  <MetricCard
                    label="End-to-end p95"
                    value="184 ms"
                    detail="22 ms faster"
                    icon={Gauge}
                    trend="down"
                  />
                  <MetricCard
                    label="Capital deployed"
                    value={paperPerformance ? `$${paperPerformance.endEquity}` : '—'}
                    detail={paperPerformance ? `Paper net change: ${paperPerformance.netChange}${portfolioSummary ? ` · ${portfolioSummary.runs} runs · cumulative ${portfolioSummary.totalNetChange} · drawdown ${portfolioSummary.peakDrawdown}` : ''}` : 'No paper snapshot yet'}
                    icon={CircleDollarSign}
                  />
                </section>

                <section className="grid min-w-0 border-b xl:grid-cols-[1.35fr_1fr]">
                  <Card className="rounded-none border-0 border-b py-0 shadow-none xl:border-b-0 xl:border-r">
                    <CardHeader className="flex-row items-start justify-between p-5 pb-0 lg:p-6 lg:pb-0">
                      <div>
                        <CardTitle className="text-base">
                          Chain event velocity
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Canonical events per second after deduplication
                        </p>
                      </div>
                      <div className="flex gap-3 font-mono text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-[var(--signal-violet)]" />{' '}
                          EVM
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-[var(--signal-lime)]" />{' '}
                          Solana
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="h-[270px] p-3 pt-5 lg:p-6 lg:pt-5">
                      <ResponsiveContainer
                        width="100%"
                        height="100%"
                        minWidth={0}
                        minHeight={0}
                        initialDimension={{ width: 800, height: 270 }}
                      >
                        <AreaChart
                          data={eventData}
                          margin={{ left: -24, right: 6 }}
                        >
                          <defs>
                            <linearGradient
                              id="solFill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--signal-lime)"
                                stopOpacity={0.16}
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--signal-lime)"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="evmFill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--signal-violet)"
                                stopOpacity={0.18}
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--signal-violet)"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            vertical={false}
                            stroke="var(--chart-grid)"
                            strokeDasharray="2 5"
                          />
                          <XAxis
                            dataKey="time"
                            tickLine={false}
                            axisLine={false}
                            tick={{
                              fill: 'var(--muted-foreground)',
                              fontSize: 11,
                            }}
                            dy={9}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            tick={{
                              fill: 'var(--muted-foreground)',
                              fontSize: 11,
                            }}
                          />
                          <ChartTooltip
                            contentStyle={{
                              background: 'var(--popover)',
                              border: '1px solid var(--border)',
                              borderRadius: 6,
                              fontSize: 12,
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="evm"
                            stroke="var(--signal-violet)"
                            fill="url(#evmFill)"
                            strokeWidth={2}
                          />
                          <Area
                            type="monotone"
                            dataKey="solana"
                            stroke="var(--signal-lime)"
                            fill="url(#solFill)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="rounded-none border-0 py-0 shadow-none">
                    <CardHeader className="flex-row items-start justify-between p-5 pb-0 lg:p-6 lg:pb-0">
                      <div>
                        <CardTitle className="text-base">
                          Decision latency
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">
                          First event seen to approved intent
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px] text-[var(--signal-lime)]"
                      >
                        HEALTHY
                      </Badge>
                    </CardHeader>
                    <CardContent className="h-[270px] p-3 pt-5 lg:p-6 lg:pt-5">
                      <ResponsiveContainer
                        width="100%"
                        height="100%"
                        minWidth={0}
                        minHeight={0}
                        initialDimension={{ width: 800, height: 270 }}
                      >
                        <RechartsLineChart
                          data={latencyData}
                          margin={{ left: -24, right: 6 }}
                        >
                          <CartesianGrid
                            vertical={false}
                            stroke="var(--chart-grid)"
                            strokeDasharray="2 5"
                          />
                          <XAxis
                            dataKey="time"
                            tickLine={false}
                            axisLine={false}
                            tick={{
                              fill: 'var(--muted-foreground)',
                              fontSize: 11,
                            }}
                            dy={9}
                          />
                          <YAxis
                            unit="ms"
                            tickLine={false}
                            axisLine={false}
                            tick={{
                              fill: 'var(--muted-foreground)',
                              fontSize: 11,
                            }}
                          />
                          <ChartTooltip
                            contentStyle={{
                              background: 'var(--popover)',
                              border: '1px solid var(--border)',
                              borderRadius: 6,
                              fontSize: 12,
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="p95"
                            stroke="var(--signal-violet)"
                            strokeWidth={2}
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="p50"
                            stroke="var(--signal-lime)"
                            strokeWidth={2}
                            dot={false}
                          />
                        </RechartsLineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </section>

                <section className="grid border-b xl:grid-cols-[1.35fr_1fr]">
                  <div className="border-b xl:border-b-0 xl:border-r">
                    <div className="flex items-center justify-between p-5 pb-3 lg:p-6 lg:pb-4">
                      <div>
                        <h2 className="text-base font-medium">
                          Opportunity radar
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Highest-scoring signals in the hunting zone
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => setActiveView('opportunities')}
                      >
                        View all <ChevronRight className="size-3.5" />
                      </Button>
                    </div>
                    <div className="overflow-x-auto px-2 pb-3 lg:px-3">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-dashed hover:bg-transparent">
                            <TableHead>Asset</TableHead>
                            <TableHead>Signal</TableHead>
                            <TableHead>Stage</TableHead>
                            <TableHead className="text-right">Score</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(rankedOpportunities ?? opportunities).map((item) => (
                            <TableRow
                              key={item.asset}
                              className="cursor-pointer border-dashed"
                              onClick={() =>
                                item.asset === 'NOVA' && setDecisionOpen(true)
                              }
                            >
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <div className="grid size-8 place-items-center rounded-md border bg-secondary font-mono text-xs">
                                    {item.asset.slice(0, 2)}
                                  </div>
                                  <div>
                                    <p className="font-medium">{item.asset}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {item.chain}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <p className="text-sm">{item.type}</p>
                                <p className="font-mono text-xs text-[var(--signal-lime)]">
                                  {item.signal}
                                </p>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className="font-normal"
                                >
                                  {item.stage}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-mono text-base">
                                  {item.score}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  /100
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                  <div className="p-5 lg:p-6">
                    <div className="mb-6 flex items-start justify-between">
                      <div>
                        <h2 className="text-base font-medium">Risk envelope</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Paper portfolio utilization
                        </p>
                      </div>
                      <div className="grid size-10 place-items-center rounded-full border border-[color:var(--signal-lime-dim)] bg-[var(--signal-lime-wash)]">
                        <ShieldCheck className="size-4 text-[var(--signal-lime)]" />
                      </div>
                    </div>
                    <div className="space-y-5">
                      {[
                        ['Daily loss', '$820 / $5,000', 16],
                        ['Capital at risk', '$24.8K / $80K', 31],
                        ['Solana exposure', '$11.2K / $30K', 37],
                        ['EVM exposure', '$13.6K / $40K', 34],
                      ].map(([label, value, progress]) => (
                        <div key={label as string}>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                              {label}
                            </span>
                            <span className="font-mono text-xs">{value}</span>
                          </div>
                          <Progress
                            value={progress as number}
                            className="h-1 bg-secondary [&_[data-slot=progress-indicator]]:bg-[var(--signal-lime)]"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border">
                      <div className="bg-card p-4">
                        <p className="text-xs text-muted-foreground">
                          Open positions
                        </p>
                        <p className="mt-2 font-mono text-xl">07</p>
                      </div>
                      <div className="bg-card p-4">
                        <p className="text-xs text-muted-foreground">
                          Daily P&amp;L
                        </p>
                        <p className="mt-2 font-mono text-xl text-[var(--signal-lime)]">
                          +$1,284
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="grid xl:grid-cols-[1.35fr_1fr]">
                  <div className="border-b xl:border-b-0 xl:border-r">
                    <div className="flex items-center justify-between p-5 pb-3 lg:p-6 lg:pb-4">
                      <div>
                        <h2 className="text-base font-medium">
                          Recent decisions
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Every action carries a complete decision trace
                        </p>
                      </div>
                      <Button
                        onClick={() => setDecisionOpen(true)}
                        variant="outline"
                        size="sm"
                      >
                        <Eye className="size-3.5" /> Explain latest
                      </Button>
                    </div>
                    <div className="overflow-x-auto px-2 pb-6 lg:px-3">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-dashed hover:bg-transparent">
                            <TableHead>Action</TableHead>
                            <TableHead>Route</TableHead>
                            <TableHead>Latency</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {executions.map((item) => (
                            <TableRow key={item.id} className="border-dashed">
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-[10px]"
                                  >
                                    {item.action}
                                  </Badge>
                                  <div>
                                    <p className="font-medium">{item.asset}</p>
                                    <p className="font-mono text-[10px] text-muted-foreground">
                                      {item.id}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {item.route}
                              </TableCell>
                              <TableCell className="font-mono text-xs">
                                {item.latency}
                              </TableCell>
                              <TableCell>
                                <span className="flex items-center gap-2 text-xs">
                                  <StatusDot
                                    tone={
                                      item.status === 'Risk gated'
                                        ? 'amber'
                                        : 'lime'
                                    }
                                  />
                                  {item.status}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                  <div className="p-5 lg:p-6">
                    <div className="mb-5 flex items-start justify-between">
                      <div>
                        <h2 className="text-base font-medium">Provider mesh</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          12 of 13 routes healthy
                        </p>
                      </div>
                      <Network className="size-5 text-muted-foreground" />
                    </div>
                    <div className="space-y-2">
                      {[
                        ['Solana · Yellowstone A', '22 ms', 'lime'],
                        ['Base · WS primary', '41 ms', 'lime'],
                        ['Ethereum · RPC B', '68 ms', 'lime'],
                        ['Solana · RPC fallback', '312 ms', 'amber'],
                      ].map(([name, latency, tone]) => (
                        <div
                          key={name}
                          className="flex items-center gap-3 rounded-md border bg-secondary/20 p-3"
                        >
                          <StatusDot tone={tone as 'lime' | 'amber'} />
                          <span className="min-w-0 flex-1 truncate text-sm">
                            {name}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {latency}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 flex items-center gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                      <Database className="size-4" /> Deduplication removed
                      4,812 duplicate events
                    </div>
                  </div>
                </section>
              </>
            ) : activeView === 'live-feed' ? (
              <LiveFeedView ecosystem={ecosystem} />
            ) : activeView === 'providers' ? (
              <ProvidersView />
            ) : activeView === 'propagation' ? (
              <PropagationView />
            ) : activeView === 'liquidity' ? (
              <LiquidityView />
            ) : activeView === 'smart-money' ? (
              <SmartMoneyView />
            ) : activeView === 'gems' ? (
              <GemView />
            ) : activeView === 'rotations' ? (
              <RotationView />
            ) : activeView === 'research' ? (
              <ResearchView />
            ) : activeView === 'execution' ? (
              <ExecutionAuditView />
            ) : activeView === 'wallets' ? (
              <WalletsView />
            ) : activeView === 'system-health' ? (
              <SystemHealthView />
            ) : activeConfig ? (
              <ModuleView
                key={activeView}
                config={activeConfig}
                viewId={activeView}
              />
            ) : null}
          </main>
        </SidebarInset>
        <DecisionSheet open={decisionOpen} onOpenChange={setDecisionOpen} />
        <SearchSheet
          open={searchOpen}
          onOpenChange={setSearchOpen}
          onNavigate={setActiveView}
        />
        <NotificationsSheet
          open={notificationsOpen}
          onOpenChange={setNotificationsOpen}
        />
      </SidebarProvider>
    </TooltipProvider>
  );
}
