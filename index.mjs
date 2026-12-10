import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const vendoredBin = resolve(__dirname, 'vendor', 'arc-check', 'bin', 'arc-check.mjs');
const monorepoBin = resolve(__dirname, '..', 'arc-check', 'bin', 'arc-check.mjs');
const localCheckBin = existsSync(vendoredBin) ? vendoredBin : monorepoBin;

export function runAction(env = process.env) {
  const dir = resolve(env.ARC_SCAN_DIR || process.cwd());
  const agentName = env.ARC_AGENT_NAME || env.GITHUB_REPOSITORY || basename(dir) || 'ci-agent';
  const register = String(env.ARC_REGISTER || 'false').toLowerCase() === 'true';
  const dryRun = String(env.ARC_DRY_RUN || (!register ? 'true' : 'false')).toLowerCase() === 'true';
  const badgeOut = resolve(env.ARC_BADGE_OUT || join(dir, 'arc-standing-badge.svg'));
  const receiptOut = resolve(env.ARC_RECEIPT_OUT || join(dir, 'arc-receipt.json'));
  const identityPath = env.ARC_IDENTITY_PATH || join(env.RUNNER_TEMP || env.TEMP || '/tmp', 'arc-ci-identity.json');

  const args = [
    localCheckBin,
    '--agent', agentName,
    '--dir', dir,
    '--json',
    '--identity', identityPath,
    '--badge-out', badgeOut,
    '--receipt-out', receiptOut,
  ];
  if (register) args.push('--register');
  else if (dryRun) args.push('--dry-run');

  let stdout = '';
  let exitCode = 0;
  try {
    stdout = execFileSync(process.execPath, args, { encoding: 'utf8' });
  } catch (err) {
    stdout = err?.stdout ? String(err.stdout) : '';
    exitCode = typeof err?.status === 'number' ? err.status : 1;
  }

  const parsed = stdout.trim() ? JSON.parse(stdout) : null;
  const receipt = parsed?.receipt;

  if (env.GITHUB_OUTPUT && receipt) {
    const lines = [
      `standing=${receipt.standing}`,
      `receipt_sha256=${receipt.receiptSha256}`,
      `passed=${String(receipt.boundaryPassed)}`,
      `badge_path=${badgeOut}`,
    ];
    appendFileSync(env.GITHUB_OUTPUT, lines.join('\n') + '\n', 'utf8');
  }

  if (env.GITHUB_STEP_SUMMARY && receipt) {
    const summary = [
      `## ΛRC Alignment & Boundary Check — \`${agentName}\``,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| **Standing** | \`${receipt.standing}\` |`,
      `| **Boundary Check** | ${receipt.boundaryPassed ? 'PASS' : 'HOLD'} (${receipt.scannedFiles} files scanned, ${receipt.highSeverityCount} high findings) |`,
      `| **Open Alignment Values** | ${receipt.valuesCount} (\`${receipt.valuesRegistryPin.slice(0, 22)}...\`) |`,
      `| **Receipt SHA-256** | \`${receipt.receiptSha256}\` |`,
      `| **Badge Path** | \`${badgeOut}\` |`,
      '',
      `Verified against [ARC Public Exchange](https://recursive-settlement.com/for-agents).`,
      '',
    ].join('\n');
    appendFileSync(env.GITHUB_STEP_SUMMARY, summary, 'utf8');
  }

  return { exitCode, parsed };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const { exitCode, parsed } = runAction(process.env);
  if (parsed?.receipt) {
    console.log(`ARC Check Action: ${parsed.receipt.standing} (${parsed.receipt.receiptSha256})`);
  }
  process.exit(exitCode);
}
