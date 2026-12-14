PROJECT MASTER SPECIFICATION

Build a production-oriented autonomous multichain Web3 intelligence,
trend-discovery, gem-discovery, research, execution, portfolio, and
continuous-learning system.

This document is the MASTER PRODUCT SPECIFICATION.

Do not interpret it as an instruction to implement every module at once.
Preserve the complete architecture, requirements, V1 and V2 roadmap,
but implement the system incrementally in validated milestones.

The long-term objective is:

WEB3
→ INGEST
→ DETECT
→ UNDERSTAND
→ FIND GEMS
→ SCORE
→ RESEARCH
→ DECIDE
→ CONTROL RISK
→ EXECUTE
→ MANAGE
→ LEARN
→ REPEAT

The product must support both:

EVM ECOSYSTEM
and
SOLANA

It should ultimately detect opportunities earlier than ordinary
dashboards by combining:

- low-latency blockchain streams
- smart-money behavior
- trend acceleration
- cross-chain propagation
- liquidity movement
- token launches
- NFT activity
- social/community signals
- developer/protocol activity
- AI research
- deterministic execution
- historical strategy performance

============================================================
CORE PRINCIPLE
============================================================

Do NOT assume this system is profitable.

Its job is to discover and test whether repeatable edge exists.

Every strategy must progress through:

RESEARCH
→ BACKTEST
→ REPLAY
→ PAPER
→ GUARDED LIVE
→ AUTONOMOUS

Autonomous capital deployment is earned through evidence.

============================================================
SYSTEM PHILOSOPHY
============================================================

This is NOT simply a sniper bot.

It is an:

AUTONOMOUS MULTICHAIN WEB3 INTELLIGENCE,
ALPHA-DISCOVERY & EXECUTION SYSTEM.

Primary objectives:

1. Detect trends before they become obvious.
2. Identify individual assets benefiting from those trends.
3. Discover genuinely skilled wallets.
4. Identify token, NFT, LP, protocol and ecosystem opportunities.
5. Research opportunities automatically.
6. Produce structured theses.
7. Score opportunities objectively.
8. Reject dangerous opportunities.
9. Execute selected strategies quickly.
10. Manage positions automatically.
11. Track exactly why every decision was made.
12. Learn which signals actually work.

============================================================
SUPPORTED ECOSYSTEMS
============================================================

EVM:

Architecture must support arbitrary EVM chains through configuration.

Examples include but are NOT limited to:

Ethereum
Base
Arbitrum
Optimism
BNB Chain
Polygon
Avalanche
Linea
Scroll
zkSync
Mantle
Monad
MegaETH
Robinhood Chain
Arc
and future EVM chains.

Do NOT hard-code business logic around these names.

Solana:

Solana must be treated as a first-class ecosystem,
not shoehorned through EVM abstractions.

============================================================
LOW-LATENCY ARCHITECTURE
============================================================

Speed is important.

The system must distinguish:

1. DATA PLANE
2. EXECUTION PLANE
3. ANALYTICS PLANE

----------------------------------------
DATA PLANE
----------------------------------------

Goal:

See interesting events as early and reliably as practical.

DO NOT rely primarily on polling.

Use streaming whenever possible.

EVM priority:

1. WebSocket subscriptions
2. logs/events
3. newHeads
4. pending transaction feeds when provider/chain supports them
5. specialized indexers
6. JSON-RPC polling as fallback

Solana priority:

1. Yellowstone/Geyser gRPC streams
2. validator-quality WebSocket streams
3. high-performance RPC
4. polling only as fallback

Architecture must support several simultaneous providers.

Examples:

EVM:
- Alchemy
- QuickNode
- Chainstack
- Ankr
- Infura
- public community RPC
- chain-owned RPC
- self-hosted node later

Solana:
- Helius
- QuickNode
- Triton
- Chainstack
- public Solana RPC
- Yellowstone-compatible providers
- self-hosted Geyser/validator infrastructure later

Create:

ProviderPool

Each provider records:

- latency
- failure rate
- success rate
- head lag
- block lag
- request capacity
- WebSocket status
- geographic region
- rate limits
- provider type
- current health

Requests must support:

FASTEST
QUORUM
FALLBACK
BROADCAST

policies.

FASTEST:
race suitable providers and accept earliest valid response.

QUORUM:
compare several providers for important state.

FALLBACK:
try providers in health/latency order.

BROADCAST:
send a signed transaction through multiple appropriate routes
where chain semantics and safety permit.

Do NOT blindly hammer public RPC endpoints.

Implement adaptive provider scoring and rate limiting.

----------------------------------------
EVENT DEDUPLICATION
----------------------------------------

Since several providers may emit the same blockchain event,
all events require canonical IDs.

Deduplicate before downstream strategy processing.

Events should preserve:

source
received_at
chain_timestamp
block/slot
transaction hash/signature
log index/instruction index
provider latency

This lets us measure information advantage.

============================================================
LATENCY OBSERVABILITY
============================================================

Latency itself is a first-class metric.

For important events store:

chain_timestamp
provider_received_at
normalized_at
strategy_received_at
decision_at
signed_at
submitted_at
first_seen_onchain_at
confirmed_at

Calculate:

data latency
decision latency
signing latency
broadcast latency
inclusion latency
end-to-end latency

Create latency dashboards by:

chain
provider
strategy
region
execution route

============================================================
EXECUTION PLANE
============================================================

The execution path must be independent from normal read RPC traffic.

Do not assume the best provider for reading is the best provider
for submitting transactions.

Create:

ExecutionRouter

============================================================
SOLANA EXECUTION
============================================================

Support pluggable routes:

NORMAL_RPC
MULTI_RPC
JITO
SPECIALIZED_LOW_LATENCY_PROVIDER

V1 should support architecture for:

- recent blockhash management
- compute unit limit
- priority fee estimation
- dynamic priority fees
- Jito tips
- transaction simulation
- transaction sending
- retry/rebroadcast
- confirmation monitoring
- blockhash expiry
- account contention handling

Jito integration should support:

single transaction submission
and
bundles when a strategy genuinely requires atomic ordered execution.

Do NOT bundle unnecessarily.

Jito tips and priority fees must be bounded by policy.

Never allow unlimited bidding.

Create maximum:

priorityFeeLamports
jitoTipLamports
totalExecutionCost

by strategy.

Support region-aware Jito endpoints later.

============================================================
EVM EXECUTION
============================================================

Support:

PUBLIC_RPC
MULTI_RPC
PRIVATE_RPC
MEV_PROTECTED
BUILDER/RELAY

through ExecutionRoute adapters.

Where supported, architecture should allow:

private transaction submission
MEV-protected submission
builder/relay routes
transaction bundles

but implementations must be chain-specific.

Never assume Flashbots semantics apply to every EVM chain.

Transactions require:

chain ID validation
nonce management
gas estimation
max fee
priority fee
slippage
deadline
minimum output
simulation when possible
contract allow/block checks
position limit
wallet limit
portfolio limit
strategy limit

============================================================
MEV AWARENESS
============================================================

MEV must be treated as both:

RISK
and
EXECUTION INFRASTRUCTURE.

The system may use legitimate private transaction/bundle/relay
infrastructure to improve transaction privacy, reduce sandwich risk,
or improve execution quality.

Do NOT implement strategies whose core behavior is malicious
front-running or intentionally exploiting users' pending transactions.

MEV analytics may detect:

- sandwich activity
- frontrunning-like wallet patterns
- backrunning activity
- toxic pools
- adverse execution environments
- unusual priority-fee competition

============================================================
HOT PATH / COLD PATH
============================================================

Architect two processing paths.

HOT PATH:

For extremely time-sensitive events.

Example:

new pool
→ parse
→ minimal validation
→ strategy filter
→ deterministic risk gate
→ execution

Target:
milliseconds/low seconds depending on chain.

NO LLM CALLS IN HOT PATH.

COLD PATH:

deep research
AI analysis
historical analysis
social analysis
wallet profiling
trend modeling
content generation

AI must not block time-sensitive execution.

============================================================
EVENT BUS
============================================================

Create typed event envelopes.

Example:

{
  eventId,
  chainId,
  ecosystem,
  eventType,
  source,
  receivedAt,
  blockNumberOrSlot,
  txHashOrSignature,
  payload,
  version
}

Event categories:

BLOCK
TRANSACTION
TRANSFER
SWAP
POOL_CREATED
LIQUIDITY_ADDED
LIQUIDITY_REMOVED
TOKEN_DEPLOYED
TOKEN_MINTED
NFT_MINT
NFT_SALE
NFT_LISTING
NFT_DELISTING
SMART_WALLET_ACTION
SOCIAL_SIGNAL
TREND_SIGNAL
GEM_SIGNAL
OPPORTUNITY_CREATED
RISK_ASSESSED
EXECUTION_INTENT
ORDER_SUBMITTED
ORDER_CONFIRMED
POSITION_OPENED
POSITION_UPDATED
POSITION_CLOSED

============================================================
NORMALIZED DOMAIN
============================================================

Canonical entities:

Chain
Provider
Wallet
WalletProfile
Token
NFTCollection
NFTAsset
Protocol
Pool
DEX
Marketplace
Transaction
Trade
Swap
Transfer
Mint
LiquidityEvent
Deployment
SocialSignal
Narrative
Trend
TrendAsset
GemCandidate
Opportunity
Thesis
Strategy
StrategyVersion
Signal
RiskAssessment
ExecutionIntent
ExecutionAttempt
Order
Position
Portfolio
StrategyResult
ProviderMetric
LatencyMetric

============================================================
TREND ENGINE
============================================================

Detect emerging changes rather than simply popularity.

Signals include:

social mention velocity
social acceleration
token creation velocity
NFT collection creation
liquidity growth
volume acceleration
wallet growth
new holders
smart-money participation
developer activity
repository activity
ecosystem activity
protocol launches
search activity
community growth
cross-chain movement
capital rotation

Trend stages:

0 INVISIBLE
1 EMERGING
2 BUILDING
3 CONFIRMING
4 TRENDING
5 CROWDED
6 EXHAUSTING

Primary hunting zone:

1 → 2 → 3

Trend scoring must consider:

velocity
acceleration
persistence
signal diversity
source quality
smart-money confirmation
capital confirmation
cross-chain confirmation
crowding

============================================================
CROSS-CHAIN PROPAGATION ENGINE
============================================================

Analyze narrative movement between ecosystems.

Track:

origin chain
first observed time
other chain appearances
lag between appearances
wallet overlap
developer overlap
token launches
liquidity inflows
smart-money participation
social overlap

Infer probable propagation paths dynamically.

Never hard-code:

Solana → Base → BNB → Arc

That is only an example.

============================================================
TREND → GEM DISCOVERY
============================================================

FIRST-CLASS FEATURE.

Whenever a trend begins forming:

create a trend universe.

Universe can contain:

tokens
NFT collections
protocols
developers
wallets
communities
liquidity pools

Find assets that may benefit disproportionately from the trend.

TokenGemScore should incorporate:

trend alignment
trend stage
relative obscurity
smart-money interest
early-holder quality
holder acceleration
volume acceleration
liquidity growth
liquidity quality
developer activity
social acceleration
catalysts
valuation context
contract risk
deployer risk
concentration risk

Gem stages:

UNKNOWN
EARLY
DISCOVERED
CONFIRMING
CROWDED

Primary target:

EARLY → DISCOVERED

Do NOT simply rank by market cap.

============================================================
NFT GEM ENGINE
============================================================

Signals:

mint velocity
unique minters
smart NFT wallets
creator history
collector quality
floor movement
listing pressure
sales velocity
holder distribution
supply
liquidity
secondary depth
social acceleration
trend alignment
wash-trading probability

============================================================
SMART MONEY ENGINE
============================================================

Discover wallets automatically.

Do not rely only on manually supplied wallet lists.

Score wallets using:

realized PnL
unrealized PnL
ROI
expectancy
win rate
profit factor
entry quality
exit quality
holding period
max drawdown
consistency
specialization
token category
NFT category
chain specialization
trend-stage timing
copyability
liquidity-adjusted performance
suspected insider behavior
suspected MEV behavior

SmartWalletScore must be explainable.

Track cohorts.

A wallet being profitable historically is not sufficient.

============================================================
AI RESEARCH ENGINE
============================================================

AI performs deep reasoning outside the critical execution hot path.

For opportunities answer:

WHAT?
WHY NOW?
WHO?
WHAT CHANGED?
WHAT EVIDENCE?
WHAT CATALYST?
WHAT RISK?
WHAT INVALIDATES IT?
HOW EARLY?
WHAT EXPOSURE?
WHAT WOULD MAKE US IGNORE IT?

Use structured outputs.

AI can:

research
summarize
cluster narratives
classify projects
compare evidence
generate thesis
challenge thesis

AI cannot:

directly sign transactions
bypass risk
alter hard spending limits
disable kill switch

============================================================
OPPORTUNITY ENGINE
============================================================

Possible actions:

BUY
SELL
COPY
SNIPE
MINT
LP
FARM
PARTICIPATE
WATCH
RESEARCH
CONTENT
IGNORE

Opportunity types:

TOKEN
NFT
LIQUIDITY
PROTOCOL
ECOSYSTEM
SOCIAL
SMART_MONEY

============================================================
STRATEGIES
============================================================

Implement modular Strategy interface.

Initial strategy catalogue:

MemeSniper
NewPair
SmartWalletCopy
TrendMomentum
TrendGem
LiquidityInflow
CrossChainRotation
NFTMint
NFTGem
NFTMomentum
NFTCopy
LPYield
Narrative
CustomStrategy

Each strategy must be:

versioned
configurable
independently enabled
independently disabled
paper-testable
backtestable where possible
observable
auditable

============================================================
TOKEN SNIPER
============================================================

Pipeline:

launch detected
→ pool detected
→ token checks
→ deployer checks
→ holder checks
→ liquidity checks
→ smart-money check
→ trend relevance
→ opportunity score
→ risk veto
→ execution eligibility

============================================================
TOKEN COPY TRADING
============================================================

smart-wallet action
→ classify action
→ wallet score
→ token analysis
→ liquidity
→ latency
→ slippage
→ strategy rules
→ risk
→ sizing
→ execute

Never blindly mirror.

============================================================
NFT COPY TRADING
============================================================

V1 REQUIRED.

smart NFT wallet purchases asset
→ collection analysis
→ wallet history
→ floor/depth
→ trend alignment
→ wash-trading risk
→ liquidity
→ price
→ opportunity score
→ risk
→ guarded execution

Also observe tracked wallet sales.

Do not automatically sell simply because they sell.

Re-evaluate thesis.

============================================================
NFT AUTO-MINTING
============================================================

V1 REQUIRED.

mint opportunity
→ mint contract
→ collection
→ creator
→ supply
→ mint price
→ mint velocity
→ smart wallets
→ allowlist/public state
→ gas
→ limits
→ risk
→ execution

Support:

public mint
allowlist mint
scheduled mint
quantity constraints
failed tx
gas controls
wallet caps
position tracking

============================================================
LP/YIELD ENGINE
============================================================

V1 REQUIRED.

Discover:

new pools
liquidity incentives
DEX farms
points programs
stable pools
volatile pools
concentrated liquidity
protocol incentives
reward campaigns

Analyze:

base fee APR
incentive APR
TVL
volume
volume/TVL
pool age
LP concentration
reward emission schedule
reward-token liquidity
reward-token volatility
impermanent loss
smart-contract risk
protocol risk
oracle risk
depeg risk
exit liquidity
smart-money LP participation

Never simply rank by APY.

Compute:

RiskAdjustedYieldScore

Explain WHY yield is high.

============================================================
RISK ENGINE
============================================================

Risk engine has absolute veto power.

Evaluate:

contract risk
deployer risk
holder concentration
liquidity
price impact
slippage
gas
MEV
wallet quality
volatility
chain health
portfolio concentration
strategy health
daily loss
market regime

Global limits:

MAX_POSITION
MAX_DAILY_LOSS
MAX_CHAIN_EXPOSURE
MAX_ASSET_EXPOSURE
MAX_TOKEN_EXPOSURE
MAX_NFT_EXPOSURE
MAX_MEME_EXPOSURE
MAX_STRATEGY_EXPOSURE
MAX_GAS
MAX_PRIORITY_FEE
MAX_JITO_TIP
MAX_TRANSACTION_VALUE

GLOBAL KILL SWITCH

============================================================
EXECUTION INTENT MODEL
============================================================

Every real transaction must flow:

Signal
→ Strategy
→ Opportunity
→ RiskAssessment
→ PolicyApproval
→ ExecutionIntent
→ Simulation
→ Signer
→ ExecutionRouter
→ Broadcast
→ Confirmation
→ PositionManager

Nothing may skip this pipeline.

============================================================
POSITION MANAGER
============================================================

Support:

take-profit
multi-level take-profit
stop-loss
trailing-stop
partial exits
time exits
thesis invalidation
liquidity-loss exit
wallet-signal invalidation
trend-stage exit
emergency exit

============================================================
PORTFOLIO ENGINE
============================================================

Track:

available capital
reserved capital
positions
realized PnL
unrealized PnL
fees
gas
MEV/tip costs
exposure by chain
exposure by asset
exposure by strategy
exposure by narrative
correlation
drawdown

============================================================
LEARNING ENGINE
============================================================

Never record only winners.

Persist every:

prediction
signal
opportunity
rejection
trade
mint
copy
LP opportunity
failed thesis

Record:

signal snapshot
trend stage
gem score
wallet score
risk score
market regime
strategy version
model version
latency
entry
exit
fees
gas
slippage
MAE
MFE
PnL
outcome

Later analyze which signals work under which conditions.

============================================================
CONTENT ENGINE
============================================================

Research may later generate:

alpha
research notes
guides
reports
thoughts
social posts
community content

Content/community feedback can become another research signal.

Keep this module logically separate from execution.

============================================================
DASHBOARD
============================================================

Pages:

Overview
Live Feed
Trend Radar
Cross-chain Radar
Gem Radar
Smart Money
Token Opportunities
Token Launches
NFT Radar
NFT Mints
NFT Smart Money
LP/Yield
Thesis Explorer
Positions
Portfolio
PnL
Strategies
Execution
Latency
Provider Health
Risk
System Health
Settings

For every action provide:

WHY DID THE SYSTEM DO THIS?

============================================================
V1
============================================================

V1 is the REAL ALPHA MVP.

Must include:

FOUNDATION
- TypeScript monorepo
- PostgreSQL
- Redis
- event queue
- strict schemas
- observability
- Docker local environment

CHAINS
- EVM adapter framework
- Solana adapter framework
- multiple RPC providers
- RPC health scoring
- RPC failover
- WebSockets
- provider racing
- event deduplication

SOLANA PERFORMANCE
- Yellowstone-compatible streaming abstraction
- high-performance WebSockets
- priority fee support
- Jito execution adapter
- recent blockhash manager
- transaction rebroadcast
- confirmation monitoring

EVM PERFORMANCE
- WebSocket ingestion
- multi-provider read routing
- multi-provider transaction routing
- pending tx adapter where supported
- private/MEV route abstraction

INTELLIGENCE
- Trend Engine
- Trend stages
- Trend → Gem
- Token Gem
- NFT Gem
- Smart Money
- wallet scoring
- Cross-chain trend tracking

RESEARCH
- structured AI Thesis Engine
- evidence store
- opportunity scoring

TRADING
- Token sniping
- Token smart-wallet copy
- NFT smart-wallet copy
- NFT auto mint
- LP/Yield discovery

RISK
- deterministic risk engine
- portfolio limits
- transaction limits
- kill switch

POSITIONS
- TP
- SL
- trailing exits
- partial exits

TESTING MODES
- research
- historical replay
- backtest foundation
- paper
- guarded live

ANALYTICS
- complete decision logs
- PnL
- strategy metrics
- latency metrics

UI
- dashboard/terminal

============================================================
V2
============================================================

After V1 demonstrates reliability:

- autonomous strategy selection
- dynamic capital allocation
- learned strategy weighting
- advanced trend propagation prediction
- market-regime detection
- strategy ensembles
- richer social intelligence
- X/Telegram/Discord graph intelligence
- advanced wallet clustering
- wallet identity/cohort inference
- NFT marketplace expansion
- advanced NFT pricing
- advanced LP optimization
- concentrated liquidity automation
- LP rebalancing
- reward harvesting automation
- advanced routing
- more private transaction routes
- more builder/relay integrations
- advanced MEV protection
- Solana leader-aware execution
- region-aware execution routing
- dedicated RPC infrastructure
- dedicated Solana Geyser infrastructure
- optional self-hosted nodes
- cross-region workers
- machine-learned opportunity ranking
- machine-learned risk models
- multi-agent research
- automated protocol discovery
- new-chain auto-discovery
- automatic chain-adapter onboarding assistance
- automated content pipeline
- strategy marketplace
- advanced backtesting
- portfolio optimizer
- predictive capital rotation model

============================================================
V2 PERFORMANCE INFRASTRUCTURE
============================================================

If data proves latency materially affects profitability,
upgrade architecture to support:

Solana:
- colocated Yellowstone/Geyser streams
- multiple geographically distributed streams
- dedicated high-performance RPC
- Jito region-aware routing
- leader-schedule-aware sending
- specialized TPU/validator routing where appropriate

EVM:
- dedicated nodes
- region-local nodes
- private mempool feeds where legitimately available
- builder/relay integration
- geographically distributed execution agents

Do NOT introduce this expensive infrastructure before data proves
latency warrants it.

============================================================
PROVIDER PHILOSOPHY
============================================================

Initially optimize for COST + REDUNDANCY.

Use:

free/public RPC
free provider tiers
multiple providers
WebSockets
streaming services where available

But build abstractions so providers can be upgraded without
rewriting strategy logic.

Public RPC endpoints should primarily provide:

fallback
redundancy
non-critical reads

Critical low-latency detection should progressively migrate toward:

persistent WebSockets
Yellowstone/Geyser
specialized feeds
dedicated infrastructure

Critical execution should progressively migrate toward:

specialized transaction routes
priority fee optimization
private relays
Jito
chain-specific execution infrastructure

============================================================
INITIAL TECH STACK
============================================================

TypeScript first.

Monorepo:
pnpm
Turborepo

Backend:
Node.js
TypeScript

Choose Fastify or NestJS based on architectural needs.
Document decision.

Database:
PostgreSQL

Choose Drizzle or Prisma.
Document decision.

Cache / jobs:
Redis
BullMQ initially

Frontend:
Next.js
TypeScript
Tailwind

Validation:
Zod

EVM:
viem preferred unless another library is justified

Solana:
official modern Solana libraries or justified alternatives

Observability:
structured logging
OpenTelemetry-compatible tracing
Prometheus-compatible metrics

Testing:
Vitest
unit tests
integration tests
provider mocks
chain fixtures
replay fixtures

============================================================
SUGGESTED MONOREPO
============================================================

apps/
    web/
    api/
    worker/
    stream-worker/
    execution-worker/

packages/
    domain/
    config/
    database/
    event-bus/
    observability/

    chain-core/
    chain-evm/
    chain-solana/

    provider-router/
    ingestion/
    normalization/

    trend-engine/
    propagation-engine/
    gem-engine/
    smart-money/

    research/
    thesis-engine/
    opportunity-engine/

    strategy-core/
    strategies/

    risk-engine/
    execution-core/
    execution-evm/
    execution-solana/

    nft-engine/
    lp-engine/

    position-manager/
    portfolio/
    analytics/
    learning/

    testing/
    shared/

Improve this structure when justified.

============================================================
SECURITY
============================================================

NEVER:

commit secrets
log private keys
log seed phrases
send private keys to AI
allow AI direct signer access

Create:

WalletSigner interface

Implement:

development signer

Design extension points for:

encrypted secret manager
KMS
HSM
hardware signer
remote signer

Separate:

RESEARCH SERVICES

from

EXECUTION SERVICES.

Ideally the research layer cannot directly access signing secrets.

============================================================
BUILD PROCESS
============================================================

This master specification is permanent project context.

Create:

docs/MASTER_SPEC.md

containing this specification.

Also create:

docs/ARCHITECTURE.md
docs/V1.md
docs/V2.md
docs/DATA_MODEL.md
docs/EXECUTION.md
docs/LATENCY.md
docs/RISK.md
docs/SECURITY.md
docs/STRATEGIES.md
docs/ROADMAP.md
docs/ADRS/

Implement sequentially.

============================================================
IMPLEMENTATION MILESTONES
============================================================

M0 FOUNDATION

- monorepo
- config
- DB
- Redis
- queue
- schemas
- logs
- metrics
- Docker
- tests

M1 CHAIN INFRASTRUCTURE

- provider router
- EVM adapter
- Solana adapter
- WebSockets
- event envelopes
- dedupe
- RPC health
- latency tracking

M2 REAL-TIME INGESTION

- EVM event streams
- Solana streams
- normalized swaps
- pools
- token deploys/mints
- NFT mints/sales
- liquidity

M3 SMART MONEY

- wallet history
- PnL computation
- wallet scoring
- cohorts
- live smart-wallet feed

M4 TREND

- trend features
- narratives
- stages
- acceleration
- propagation

M5 GEM

- trend universes
- token gems
- NFT gems
- rankings

M6 RESEARCH

- evidence collection
- AI thesis
- opportunity model

M7 PAPER EXECUTION

- strategy interface
- simulation
- paper broker
- position management
- TP/SL/trailing

M8 SOLANA EXECUTION

- priority fees
- Jito
- execution router
- guarded transactions

M9 EVM EXECUTION

- routing
- private route abstraction
- guarded transactions

M10 STRATEGIES

- Token Snipe
- Token Copy
- NFT Copy
- NFT Mint
- Trend Gem
- LP Yield

M11 PORTFOLIO / LEARNING

- PnL
- analytics
- outcomes
- strategy reports

M12 DASHBOARD

- full operator terminal

============================================================
IMPORTANT IMPLEMENTATION RULE
============================================================

At the start of each milestone:

1. explain what will be built
2. identify dependencies
3. implement
4. run tests
5. run lint
6. run typecheck
7. run build
8. fix failures
9. document what changed
10. commit logically if Git is available

Do NOT silently move to the next milestone.

============================================================
FIRST ACTION
============================================================

Inspect the repository.

If empty:

create the monorepo and persist this full master specification.

Then begin M0.

Do NOT request:

private keys
wallet funding
paid APIs

during M0.

Use mock/configurable providers.

At completion of M0 report:

- repo tree
- architectural choices
- working services
- tests
- commands
- limitations
- next milestone

Then STOP for review.