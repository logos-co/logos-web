import * as migration_20260528_233905_initial from './20260528_233905_initial';
import * as migration_20261004_112256_site_publish_reservations from './20261004_112256_site_publish_reservations';
import * as migration_20261008_114148_payload_3_90 from './20261008_114148_payload_3_90';
import * as migration_20261104_085127_resource_renames from './20261104_085127_resource_renames';
import * as migration_20261105_091120_user_roles from './20261105_091120_user_roles';
import * as migration_20261125_164040_change_request_audit from './20261125_164040_change_request_audit';
import * as migration_20261209_175452_press_collections from './20261209_175452_press_collections';
import * as migration_20261209_185916_press_image_overrides from './20261209_185916_press_image_overrides';
import * as migration_20261209_222607_press_publish_reservations from './20261209_222607_press_publish_reservations';
import * as migration_20261209_223139_press_waku_blog from './20261209_223139_press_waku_blog';
import * as migration_20261217_164331_remove_legacy_press_fields from './20261217_164331_remove_legacy_press_fields';

export const migrations = [
  {
    up: migration_20260528_233905_initial.up,
    down: migration_20260528_233905_initial.down,
    name: '20260528_233905_initial',
  },
  {
    up: migration_20261004_112256_site_publish_reservations.up,
    down: migration_20261004_112256_site_publish_reservations.down,
    name: '20261004_112256_site_publish_reservations',
  },
  {
    up: migration_20261008_114148_payload_3_90.up,
    down: migration_20261008_114148_payload_3_90.down,
    name: '20261008_114148_payload_3_90',
  },
  {
    up: migration_20261104_085127_resource_renames.up,
    down: migration_20261104_085127_resource_renames.down,
    name: '20261104_085127_resource_renames',
  },
  {
    up: migration_20261105_091120_user_roles.up,
    down: migration_20261105_091120_user_roles.down,
    name: '20261105_091120_user_roles',
  },
  {
    up: migration_20261125_164040_change_request_audit.up,
    down: migration_20261125_164040_change_request_audit.down,
    name: '20261125_164040_change_request_audit',
  },
  {
    up: migration_20261209_175452_press_collections.up,
    down: migration_20261209_175452_press_collections.down,
    name: '20261209_175452_press_collections',
  },
  {
    up: migration_20261209_185916_press_image_overrides.up,
    down: migration_20261209_185916_press_image_overrides.down,
    name: '20261209_185916_press_image_overrides',
  },
  {
    up: migration_20261209_222607_press_publish_reservations.up,
    down: migration_20261209_222607_press_publish_reservations.down,
    name: '20261209_222607_press_publish_reservations',
  },
  {
    up: migration_20261209_223139_press_waku_blog.up,
    down: migration_20261209_223139_press_waku_blog.down,
    name: '20261209_223139_press_waku_blog',
  },
  {
    up: migration_20261217_164331_remove_legacy_press_fields.up,
    down: migration_20261217_164331_remove_legacy_press_fields.down,
    name: '20261217_164331_remove_legacy_press_fields'
  },
];
