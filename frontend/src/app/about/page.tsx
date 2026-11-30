import type { Metadata } from "next";
import Link from "next/link";
import { External } from "@/components/ui";
import { AUTHOR, REPOSITORY, repositoryFile } from "@/lib/site";

export const metadata: Metadata = {
  title: "About this project",
  description: `What Raisonné Foundation is, how it works and who built it: ${AUTHOR.name}.`,
};

// The path a fact takes to this page. Step 4 re-reads steps 1 and 2 itself, so it doesn't depend on step 3.
const FLOW = [
  {
    name: "Contracts on Sepolia",
    does: "FundShare, FundGovernor with a timelock, FundTreasury and ArtRegistry. Only a passed vote can add art or move money.",
  },
  {
    name: "IPFS",
    does: "Each artwork's metadata and each acquisition's list of works. The chain stores only the list's Merkle root.",
  },
  {
    name: "This site's server",
    does: "Reads the chain and IPFS, checks every proposal, and keeps one snapshot, refreshed each minute.",
  },
  {
    name: "Your browser",
    does: "Shows the snapshot, then re-checks proposals and proofs against the chain on its own.",
  },
];

const READING: { href: string; label: string; what: string; internal?: true }[] = [
  { href: REPOSITORY, label: "Source code", what: "Contracts, tests, scripts and this site." },
  { href: repositoryFile("README.md"), label: "Design decisions", what: "Why each contract works the way it does, and the limits accepted." },
  { href: repositoryFile("AUDIT.md"), label: "Self-audit", what: "Findings from reviewing the code against its own guarantees." },
  { href: repositoryFile("DEPLOYMENTS.md"), label: "Deployment walkthrough", what: "Every step on Sepolia, transaction by transaction." },
  {
    href: `${REPOSITORY}/tree/main/frontend#verification-script`,
    label: "Verify it yourself",
    what: "A script that rebuilds every acquisition without this site.",
  },
  { href: "/contracts", label: "Contracts", what: "Addresses and live state, on this site.", internal: true },
];

export default function AboutPage() {
  return (
    <>
      <h1>About this project</h1>
      <div className="about">
        <div className="about-story">
          <p className="lede">
            Raisonné Foundation is a working demo of an on-chain art fund, not a real one: its ether has no value and no
            one can invest. Everything, from the contracts to this website, is open source.
          </p>

          <section>
            <h2>The problem it solves</h2>
            <p>
              Most NFT collections keep a pointer their issuer can change, so &ldquo;frozen metadata&rdquo; is a promise.
              Here each acquisition commits a Merkle root through a shareholder vote, and no function can alter an
              approved root, not even with the deployer&apos;s key.
            </p>
          </section>

          <section>
            <h2>How it works</h2>
            <ol className="about-flow">
              {FLOW.map((step, i) => (
                <li key={step.name}>
                  <span className="about-step" aria-hidden="true">
                    {i + 1}
                  </span>
                  <strong>{step.name}</strong>
                  <span>{step.does}</span>
                </li>
              ))}
            </ol>
            <p className="about-back muted small">
              <span aria-hidden="true" />
              Step 4 doesn&apos;t trust step 3: it asks the chain and IPFS directly.
            </p>
          </section>

          <section>
            <h2>Read further</h2>
            <ul className="about-reading">
              {READING.map((r) => (
                <li key={r.label}>
                  {r.internal ? <Link href={r.href}>{r.label}</Link> : <External href={r.href}>{r.label} ↗</External>}
                  <span>{r.what}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="about-sheet" aria-label="Project facts and author">
          <dl>
            <dt>Status</dt>
            <dd>Live on Sepolia, Ethereum&apos;s test network, since 20 October 2026</dd>
            <dt>Built for</dt>
            <dd>Capstone of the Alchemy University Ethereum bootcamp</dd>
            <dt>Contracts</dt>
            <dd>Four, tested with Foundry: unit, integration and invariant tests</dd>
            <dt>Stack</dt>
            <dd>Solidity, Foundry, OpenZeppelin, Next.js, viem</dd>
          </dl>
          <div className="about-author">
            <span className="about-initials" aria-hidden="true">
              {AUTHOR.initials}
            </span>
            <span className="about-name">Built by {AUTHOR.name}</span>
            <span className="about-role muted">{AUTHOR.role}</span>
            <span className="about-links">
              <External href={AUTHOR.github.url}>GitHub · {AUTHOR.github.handle} ↗</External>
              <External href={AUTHOR.linkedin}>LinkedIn ↗</External>
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}
