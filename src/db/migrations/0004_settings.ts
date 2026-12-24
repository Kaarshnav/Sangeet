import type { Migration } from '../migrate';

/** Small key/value table for app settings, starting with the theme choice (E03-REQ-10). */
export const migration0004: Migration = {
  version: 4,
  name: 'settings',
  async up(tx) {
    await tx.execute(
      'CREATE TABLE settings (key TEXT NOT NULL PRIMARY KEY, value TEXT NOT NULL)',
    );
  },
};
