import {
  createPublicClient,
  http,
  isAddressEqual,
  parseEventLogs,
  type Abi,
  type ContractEventName,
  type Hex,
  type Log,
  type PublicClient,
} from "viem";
import { sepolia } from "viem/chains";
import { ArtRegistry, FundGovernor, FundShare } from "@/generated/contracts";

// First block of the deployment: every log scan starts here.
export const DEPLOYMENT_BLOCK = 11958427n;

// Alchemy's free tier answers 429 when a burst of requests goes over its rate. viem's own retry
// doubles its wait each time (about a minute over 8 tries), which pushed the snapshot past Next's
// prerender time limit. Instead, each process keeps at most MAX_IN_FLIGHT requests open, and a 429 is
// retried after a fixed wait (or the server's Retry-After) for up to RATE_LIMIT_BUDGET_MS.
const MAX_IN_FLIGHT = 4;
const RATE_LIMIT_WAIT_MS = 1_000;
const RATE_LIMIT_BUDGET_MS = 20_000;

let inFlight = 0;
const queue: (() => void)[] = [];
const acquire = () =>
  inFlight < MAX_IN_FLIGHT ? (inFlight++, Promise.resolve()) : new Promise<void>((resolve) => queue.push(resolve));
// A freed slot passes straight to the next request in line, so the count stays the same.
const release = () => {
  const next = queue.shift();
  if (next) next();
  else inFlight--;
};

const pacedFetch: typeof fetch = async (input, init) => {
  const deadline = Date.now() + RATE_LIMIT_BUDGET_MS;
  for (;;) {
    await acquire();
    let response: Response;
    try {
      response = await fetch(input, init);
    } finally {
      release();
    }
    const left = deadline - Date.now();
    if (response.status !== 429 || left <= 0) return response;
    const wait = Number(response.headers.get("Retry-After")) * 1000 || RATE_LIMIT_WAIT_MS;
    await new Promise((resolve) => setTimeout(resolve, Math.min(wait, left)));
  }
};

// viem still retries other failures (network errors, 5xx) once; its timeout covers a request's whole
// rate-limit budget.
// Note: viem errors embed the RPC URL, API key included. Never log or render them raw.
export function createClient(rpcUrl: string): PublicClient {
  return createPublicClient({
    chain: sepolia,
    transport: http(rpcUrl, { fetchFn: pacedFetch, retryCount: 1, timeout: RATE_LIMIT_BUDGET_MS + 10_000 }),
  });
}

// Alchemy's free tier refuses eth_getLogs over more than 10 blocks (inclusive).
const ALCHEMY_FREE_MAX_RANGE = 10n;

export type ScanOptions = {
  fromBlock?: bigint;
  toBlock?: bigint;
  // Provider cap on eth_getLogs block span (Alchemy free tier: 10, inclusive).
  maxRange?: bigint;
  // Only read these blocks (from discoverLogBlocks) instead of the whole range; neighbours share a request.
  blocks?: bigint[];
  concurrency?: number;
};

export const LOG_EMITTERS = [FundGovernor.address, FundShare.address, ArtRegistry.address] as const;

// One eth_getLogs per chunk for all project contracts at once, then decode per contract.
// Result is ordered by (blockNumber, logIndex).
export async function scanLogs(client: PublicClient, opts: ScanOptions = {}) {
  const fromBlock = opts.fromBlock ?? DEPLOYMENT_BLOCK;
  const toBlock = opts.toBlock ?? (await client.getBlockNumber());
  const maxRange = opts.maxRange ?? toBlock - fromBlock + 1n;

  const chunks: [bigint, bigint][] = [];
  if (opts.blocks) {
    // Neighbouring blocks share a request, as far as the provider's span allows. The extra blocks in a
    // span only add project logs Etherscan didn't list, never other contracts' logs.
    const span = opts.maxRange ?? ALCHEMY_FREE_MAX_RANGE;
    for (const b of opts.blocks) {
      if (b < fromBlock || b > toBlock) continue;
      const last = chunks.at(-1);
      if (last && b - last[0] < span) last[1] = b;
      else chunks.push([b, b]);
    }
  } else {
    for (let start = fromBlock; start <= toBlock; start += maxRange) {
      const end = start + maxRange - 1n;
      chunks.push([start, end < toBlock ? end : toBlock]);
    }
  }

  const address = [...LOG_EMITTERS];
  const raw: Log[] = [];
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const [from, to] = chunks[next++];
      raw.push(...(await client.getLogs({ address, fromBlock: from, toBlock: to })));
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 2 }, worker));

  raw.sort((a, b) => Number(a.blockNumber! - b.blockNumber!) || a.logIndex! - b.logIndex!);
  return { toBlock, logs: raw };
}

export type ScanResult = Awaited<ReturnType<typeof scanLogs>>;

// Decode one event of one contract. Filter by emitter first: FundShare and ArtRegistry
// both emit Transfer(address,address,uint256) with the same topic.
export function eventsOf<const TAbi extends Abi, TEvent extends ContractEventName<TAbi>>(
  scan: ScanResult,
  contract: { address: Hex; abi: TAbi },
  eventName: TEvent,
) {
  const logs = scan.logs.filter((l) => isAddressEqual(l.address, contract.address));
  return parseEventLogs({ abi: contract.abi, eventName, logs });
}
