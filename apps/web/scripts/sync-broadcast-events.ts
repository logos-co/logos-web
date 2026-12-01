import { join } from 'node:path'

import {
  importBroadcastEventsSnapshot,
  prepareBroadcastEventsSnapshot,
  syncBroadcastEventsSnapshot,
} from '../lib/broadcast-events-snapshot'

const filename = join(
  import.meta.dirname,
  '..',
  'lib',
  'data',
  'broadcast-events.snapshot.json'
)
const args = process.argv.slice(2)
if (!args.length) {
  await syncBroadcastEventsSnapshot(filename)
} else if (args.length === 1 && args[0] === '--use-snapshot') {
  await prepareBroadcastEventsSnapshot(filename)
} else if (args.length === 2 && args[0] === '--from-file') {
  await importBroadcastEventsSnapshot(filename, args[1]!)
} else {
  throw new Error('Expected --use-snapshot or --from-file <calendar.json>')
}
