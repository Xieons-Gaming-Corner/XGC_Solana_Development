import { Buffer } from 'buffer';
globalThis.Buffer ??= Buffer;
const report = error => { const el = document.getElementById('status'); if (el) el.textContent = 'Website error: ' + (error?.message || String(error)) + '. Refresh after the latest deployment finishes.'; console.error(error); };
window.addEventListener('error', event => report(event.error || event.message));
window.addEventListener('unhandledrejection', event => report(event.reason));
import('./main.js').catch(report);
