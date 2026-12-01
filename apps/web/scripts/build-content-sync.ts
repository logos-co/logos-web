import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeContentSyncReport } from '../lib/content-sync-report'

const directory = mkdtempSync(join(tmpdir(), 'logos-content-sync-'))
try {
  const build = spawnSync('pnpm', ['build:app'], {
    stdio: 'inherit',
    env: { ...process.env, CONTENT_SYNC_DIR: directory },
  })
  if (build.error) throw build.error
  if (build.status === 0) {
    try {
      writeContentSyncReport(directory, process.cwd())
    } catch (error) {
      // The production check also detects a missing report.
      console.error('[content-sync] Could not verify the static export', error)
    }
  } else {
    process.exitCode = build.status ?? 1
  }
} finally {
  rmSync(directory, { recursive: true, force: true })
}
