# XGC Solana Development

## OFFICIAL SUPPORT SERVER: 
[![Discord Widget](https://discord.com/api/guilds/829181609156411463/widget.png?style=banner2)](https://discord.gg/Xieon)


Devnet demonstration frontend for the existing XGC Dev Token sale. No new mint or Rust deployment is required. This repository is a WEBSITE, not an Anchor workspace. It does not contain wallet secrets or replace your deployed program.

## Publish on GitHub Pages

1. Create a public repository named `XGC_Solana_Development` (recommended organization: Xieons-Gaming-Corner).
2. Extract the ZIP. Put its CONTENTS at the repository root, not inside another directory. Ensure `.github/workflows/pages.yml` is included (it may be hidden in your file manager).
3. Use a branch named `main`. Repository Settings > Pages > Source: **GitHub Actions**. Do NOT choose Deploy from a branch or /docs for this Vite project.
4. Commit/push the files to main. If the first workflow ran before Pages was enabled, rerun it from Actions > Deploy XGC devnet website > Run workflow.
5. Wait for both build and deploy to succeed. Settings > Pages > Visit site.
6. For the organization above, the expected address is `https://xieons-gaming-corner.github.io/XGC_Solana_Development/`. Use GitHub's displayed URL as authoritative.

The Vite relative base supports repository subpaths. Do not open index.html directly from disk. Pages publishes the compiled dist directory, not the source root.

## Local development

Install Node.js 22. In this directory:

```sh
npm install
npm run dev
```

Production check:

```sh
npm run build
npm run preview
```

The package was assembled without npm/network execution; it has NOT been built or browser-tested here. GitHub Actions performs the first actual dependency installation and build. After a successful local install, commit package-lock.json and switch the workflow's install command to `npm ci --no-audit --no-fund` for reproducible installs. Never commit node_modules or dist.

## Buyer flow

1. Switch Solflare to Devnet and connect using Connect Solflare.
2. Fund the connected PUBLIC address with test SOL from https://faucet.solana.com/ . Never send real/mainnet SOL for this demo.
3. Enter 1–498 whole tokens and review the displayed SOL cost.
4. Click Buy XGC, confirm the site's review, then approve in Solflare.
5. Wait for confirmation and inspect the transaction link. Do not repeatedly click Buy when confirmation is uncertain.

The official Solflare SDK handles extension/web/mobile connection paths. Desktop extension is the simplest first test; mobile flows must be tested separately on the actual device. The page never accepts a private key or recovery phrase.

Purchases create the buyer ATA if necessary in the SAME transaction as buy. Transaction fees and ATA rent are additional to the token purchase cost. Repeating a confirmed purchase buys more tokens.

## Withdrawal

Only the original admin stored in Sale, or `F4bqmo7DS1gEjQJbpQZYyjn6vSAekh2JPMwcJ4SN7Tha`, sees the withdrawal panel. The on-chain contract independently enforces permissions. Either can withdraw all available proceeds to itself without the other signing. The fee vault's rent minimum remains. Authorization does not grant upgrade rights. Each wallet needs devnet SOL for transaction fees.

## Existing configuration

- Network: devnet ONLY (there is no mainnet toggle).
- Program: `fC2GGq5tsPSz6azx8PXXbGquPwqeX9LiSJFfcm36wCT`
- Mint: `Cbq5batcf3RZALXCJerLDEmbu5SU4nBe349m5umbFdka`
- Price: 1,708,557 lamports per whole XGC (0.001708557 SOL); not a USD peg.
- Decimals: 9.
- Mint authority: reported revoked in setup; live status is fetched by the page.
- Starting minted supply: 10,000. Burning can reduce supply; revocation prevents new minting.
- Existing inventory and balances are fetched, not reset.

Sale layout is checked against the existing discriminator, owner, mint, vaults, price and decimals. The sold counter is the stored program counter, not a reconstruction of past history.

The contract remains upgradeable unless program upgrade authority is separately revoked. No claim of audit or production readiness is made. Do not revoke program upgrade authority until testing/review is complete.

## RPC and security

This package uses the public `https://api.devnet.solana.com` RPC. It may throttle or reject browser requests. If reads fail with 403/429 or CORS errors, use a browser-enabled DEVNET RPC and restrict its browser key by allowed origin where supported. The endpoint is the RPC constant in src/main.js. Everything bundled into a static page is public; no secret RPC credentials belong there.

Read-only refresh runs on load, after transactions, or when Refresh is clicked; there is no aggressive polling. For wallet account changes, refresh balances or disconnect and reconnect. If confirmation times out, inspect Explorer before retrying. Browser balances may briefly lag confirmation.

## Hosting policy

**THIS IS A ``DEVNET`` DEM. GitHub Pages restricts sites primarily directed at commercial transactions. Will move hosting before ``mainnet`` deployment  whose terms permit your production use before real-money sales. A mainnet launch is a separate deployment and review, not merely a frontend switch.

## Files,

- index.html: page markup.
- src/main.js: Solflare SDK, chain reads, purchases and withdrawals.
- src/style.css: responsive styling.
- .github/workflows/pages.yml: build and Pages deployment.
- package.json, vite.config.js: frontend dependencies/build configuration.

Retain your working Rust source/Playground export separately. Never upload wallet exports, seed phrases, private keys or Playground browser storage.
