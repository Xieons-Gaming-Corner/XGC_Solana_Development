import { Buffer } from 'buffer';
import { Connection, PublicKey, Transaction, TransactionInstruction, SystemProgram, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getMint, getAccount, getAssociatedTokenAddress, createAssociatedTokenAccountIdempotentInstruction } from '@solana/spl-token';
import Solflare from '@solflare-wallet/sdk';
import './style.css';

globalThis.Buffer ??= Buffer;
const RPC = 'https://api.devnet.solana.com';
const connection = new Connection(RPC, 'confirmed');
const wallet = new Solflare({ network: 'devnet' });
const PROGRAM = new PublicKey('fC2GGq5tsPSz6azx8PXXbGquPwqeX9LiSJFfcm36wCT');
const MINT = new PublicKey('Cbq5batcf3RZALXCJerLDEmbu5SU4nBe349m5umbFdka');
const SECOND = new PublicKey('F4bqmo7DS1gEjQJbpQZYyjn6vSAekh2JPMwcJ4SN7Tha');
const PRICE = 1708557n;
const [SALE] = PublicKey.findProgramAddressSync([Buffer.from('sale')], PROGRAM);
const [VAULT] = PublicKey.findProgramAddressSync([Buffer.from('vault'), MINT.toBuffer()], PROGRAM);
const [FEES] = PublicKey.findProgramAddressSync([Buffer.from('fees')], PROGRAM);
const $ = id => document.getElementById(id);
let busy = false, state = null;
const explorer = (kind, id) => `https://explorer.solana.com/${kind}/${id}?cluster=devnet`;
function fmt(amount, decimals = 9) {
  const s = amount.toString().padStart(decimals + 1, '0');
  if (!decimals) return s;
  const fraction = s.slice(-decimals).replace(/0+$/, '');
  return s.slice(0, -decimals) + (fraction ? '.' + fraction : '');
}
function note(message) { $('status').textContent = message; $('log').textContent = `${new Date().toLocaleTimeString()} ${message}\n` + $('log').textContent; }
function authorized() { return !!(wallet.publicKey && state && (wallet.publicKey.equals(state.admin) || wallet.publicKey.equals(SECOND))); }
function controls() {
  $('connect').disabled = busy || !!wallet.publicKey;
  $('disconnect').disabled = busy || !wallet.publicKey;
  $('refresh').disabled = busy;
  $('quantity').disabled = busy;
  $('buy').disabled = busy || !wallet.publicKey || !state;
  $('buy').textContent = wallet.publicKey ? 'Buy XGC' : 'Connect wallet to buy';
  $('adminPanel').hidden = !authorized();
  $('withdraw').disabled = busy || !authorized() || !state || state.available <= 0;
  $('wallet').textContent = wallet.publicKey?.toBase58() ?? 'Not connected';
}
function quantity() {
  const n = Number($('quantity').value);
  if (!Number.isSafeInteger(n) || n < 1 || n > 498) throw new Error('Enter a whole number from 1 through 498.');
  return n;
}
$('quantity').addEventListener('input', () => { try { $('cost').textContent = fmt(BigInt(quantity()) * PRICE) + ' SOL'; } catch { $('cost').textContent = 'Enter 1–498 whole tokens'; } });
async function disc(name) { return Buffer.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('global:' + name))).slice(0, 8)); }
async function refresh() {
  const [mint, vault, sale, fees] = await Promise.all([
    getMint(connection, MINT, 'confirmed'), getAccount(connection, VAULT, 'confirmed'),
    connection.getAccountInfo(SALE, 'confirmed'), connection.getAccountInfo(FEES, 'confirmed')
  ]);
  if (!sale || !sale.owner.equals(PROGRAM) || sale.data.length < 152) throw new Error('Unexpected sale account. Transactions disabled.');
  const data = Buffer.from(sale.data);
  const expected = Buffer.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('account:Sale'))).slice(0, 8));
  if (!data.subarray(0, 8).equals(expected)) throw new Error('Sale account discriminator mismatch.');
  const readKey = start => new PublicKey(data.subarray(start, start + 32));
  if (!readKey(40).equals(MINT) || !readKey(72).equals(VAULT) || !readKey(104).equals(FEES) || data.readBigUInt64LE(136) !== PRICE) throw new Error('Sale configuration mismatch.');
  if (!fees || !fees.owner.equals(PROGRAM) || !vault.owner.equals(SALE) || !vault.mint.equals(MINT) || mint.decimals !== 9) throw new Error('Vault/mint verification failed.');
  const rent = await connection.getMinimumBalanceForRentExemption(fees.data.length, 'confirmed');
  const next = { admin: readKey(8), mint, inventory: vault.amount, available: Math.max(0, fees.lamports - rent), sold: data.readBigUInt64LE(144) };
  $('inventory').textContent = fmt(vault.amount) + ' XGC';
  $('supply').textContent = fmt(mint.supply) + ' XGC';
  $('authority').textContent = mint.mintAuthority ? 'Active — not revoked' : 'Revoked';
  $('sold').textContent = next.sold.toString();
  $('proceeds').textContent = fmt(BigInt(next.available));
  if (wallet.publicKey) {
    const user = wallet.publicKey;
    const ata = await getAssociatedTokenAddress(MINT, user);
    const [lamports, account] = await Promise.all([connection.getBalance(user, 'confirmed'), connection.getAccountInfo(ata, 'confirmed')]);
    $('sol').textContent = fmt(BigInt(lamports));
    $('tokens').textContent = account ? fmt((await getAccount(connection, ata, 'confirmed')).amount) : '0';
  } else { $('sol').textContent = '—'; $('tokens').textContent = '—'; }
  state = next; controls();
}
async function execute(label, work) {
  if (busy) return;
  busy = true; controls();
  try { await work(); }
  catch (error) {
    console.error(error);
    note(`${label}: ${error.message ?? String(error)}`);
    if (error.logs) $('log').textContent += '\n' + error.logs.join('\n');
  } finally { busy = false; controls(); }
}
async function send(instructions) {
  if (!wallet.publicKey) throw new Error('Connect Solflare first.');
  const signer = wallet.publicKey;
  const latest = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: signer, ...latest }).add(...instructions);
  note('Review the devnet transaction in Solflare.');
  const signed = await wallet.signTransaction(tx);
  if (!wallet.publicKey?.equals(signer)) throw new Error('Wallet changed; transaction not submitted.');
  const signature = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 3 });
  const link = document.createElement('a'); link.href = explorer('tx', signature); link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = signature;
  const p = document.createElement('p'); p.append(link); $('transactions').prepend(p);
  note('Submitted. Waiting for confirmation. Do not retry while pending.');
  try {
    const result = await connection.confirmTransaction({ signature, ...latest }, 'confirmed');
    if (result.value.err) throw new Error(JSON.stringify(result.value.err));
  } catch (error) { throw new Error(`Confirmation not established: ${error.message}. Check the transaction link before retrying.`); }
  return signature;
}
$('connect').onclick = () => execute('Connection', async () => { await wallet.connect(); if (!wallet.publicKey) throw new Error('Connection not approved.'); await refresh(); note('Solflare connected. Ready on devnet.'); });
$('disconnect').onclick = () => execute('Disconnect', async () => { await wallet.disconnect(); $('sol').textContent = '—'; $('tokens').textContent = '—'; note('Disconnected.'); });
$('refresh').onclick = () => execute('Refresh', async () => { state = null; await refresh(); note('Balances refreshed from devnet.'); });
wallet.on('disconnect', () => { $('sol').textContent = '—'; $('tokens').textContent = '—'; controls(); });
wallet.on('accountChanged', () => { state = null; controls(); note('Wallet account changed. Refresh balances before continuing.'); });
$('buy').onclick = () => execute('Purchase', async () => {
  const amount = quantity(); state = null; await refresh();
  const raw = BigInt(amount) * 1000000000n;
  if (state.inventory < raw) throw new Error('Insufficient sale inventory.');
  if (!window.confirm(`Buy ${amount} XGC for ${fmt(BigInt(amount) * PRICE)} devnet SOL, plus network fees and token-account rent if required?`)) return;
  const buyer = wallet.publicKey;
  if (!buyer) throw new Error('Connect a wallet.');
  const ata = await getAssociatedTokenAddress(MINT, buyer);
  const encoded = Buffer.alloc(8); encoded.writeBigUInt64LE(BigInt(amount));
  const instruction = new TransactionInstruction({ programId: PROGRAM, keys: [
    { pubkey: SALE, isSigner: false, isWritable: true }, { pubkey: SALE, isSigner: false, isWritable: false },
    { pubkey: VAULT, isSigner: false, isWritable: true }, { pubkey: FEES, isSigner: false, isWritable: true },
    { pubkey: buyer, isSigner: true, isWritable: true }, { pubkey: ata, isSigner: false, isWritable: true },
    { pubkey: MINT, isSigner: false, isWritable: false }, { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
  ], data: Buffer.concat([await disc('buy'), encoded]) });
  await send([createAssociatedTokenAccountIdempotentInstruction(buyer, ata, buyer, MINT), instruction]);
  note(`Purchase confirmed: ${amount} XGC. Refreshing balances…`);
  try { await refresh(); note(`Purchase confirmed: ${amount} XGC. Balances refreshed.`); } catch (e) { note(`Purchase confirmed, but balance refresh failed: ${e.message}. Do not repeat the purchase to refresh.`); }
});
$('withdraw').onclick = () => execute('Withdrawal', async () => {
  state = null; await refresh();
  if (!authorized()) throw new Error('This wallet is not authorized.');
  if (state.available <= 0) throw new Error('No proceeds available above the rent reserve.');
  if (!window.confirm(`Withdraw all available proceeds (currently ${fmt(BigInt(state.available))} devnet SOL) to ${wallet.publicKey.toBase58()}?`)) return;
  const instruction = new TransactionInstruction({ programId: PROGRAM, keys: [
    { pubkey: SALE, isSigner: false, isWritable: false }, { pubkey: FEES, isSigner: false, isWritable: true },
    { pubkey: wallet.publicKey, isSigner: true, isWritable: true }, { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false }
  ], data: await disc('collect_fees') });
  await send([instruction]); note('Withdrawal confirmed.');
  try { await refresh(); } catch (e) { note(`Withdrawal confirmed, but balance refresh failed: ${e.message}.`); }
});
for (const [label, address] of [['Sale program', PROGRAM], ['Token mint', MINT], ['Token vault', VAULT], ['SOL proceeds vault', FEES]]) {
  const row = document.createElement('div'); row.className = 'address';
  const title = document.createElement('span'); title.textContent = label;
  const link = document.createElement('a'); link.href = explorer('address', address.toBase58()); link.textContent = address.toBase58(); link.target = '_blank'; link.rel = 'noopener noreferrer'; row.append(title, link); $('addresses').append(row);
}
controls(); execute('Initial load', async () => { await refresh(); note('Devnet sale loaded. Connect Solflare to buy.'); });
