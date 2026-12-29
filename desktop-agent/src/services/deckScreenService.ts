import { db } from '../core/database/connection';
import { logger } from '../core/logger/winston';
import { WebsiteRegistryService } from './websiteRegistryService';
import { WorkspaceService } from './workspaceService';
import crypto from 'crypto';

export type DeckItemType = 'app' | 'website' | 'workspace' | 'system_action';

export interface SystemActionDef {
  id: string;
  name: string;
  icon: string;
  event: string;
}

export const SYSTEM_ACTIONS: SystemActionDef[] = [
  // Audio & Display (default seeded screen)
  { id: 'system:volume-up', name: 'Volume Up', icon: 'volume_up', event: 'system:volume-up' },
  { id: 'system:volume-down', name: 'Volume Down', icon: 'volume_down', event: 'system:volume-down' },
  { id: 'system:volume-mute', name: 'Toggle Silent', icon: 'volume_off', event: 'system:volume-mute' },
  { id: 'system:brightness-up', name: 'Brightness Up', icon: 'brightness_high', event: 'system:brightness-up' },
  { id: 'system:brightness-down', name: 'Brightness Down', icon: 'brightness_low', event: 'system:brightness-down' },
  // 1. Media Playback
  { id: 'system:media-play-pause', name: 'Play / Pause', icon: 'play_pause', event: 'system:media-play-pause' },
  { id: 'system:media-prev', name: 'Prev Track', icon: 'skip_previous', event: 'system:media-prev' },
  { id: 'system:media-next', name: 'Next Track', icon: 'skip_next', event: 'system:media-next' },
  { id: 'system:media-stop', name: 'Stop Media', icon: 'stop_media', event: 'system:media-stop' },
  // 2. Power & Session
  { id: 'system:power-lock', name: 'Lock PC', icon: 'lock', event: 'system:power-lock' },
  { id: 'system:power-sleep', name: 'Sleep PC', icon: 'sleep', event: 'system:power-sleep' },
  { id: 'system:power-display-off', name: 'Display Off', icon: 'display_off', event: 'system:power-display-off' },
  { id: 'system:power-restart', name: 'Restart PC', icon: 'restart', event: 'system:power-restart' },
  { id: 'system:power-shutdown', name: 'Shutdown PC', icon: 'power_off', event: 'system:power-shutdown' },
  // 4. Screen Capture & Utilities
  { id: 'system:capture-snip', name: 'Snipping Tool', icon: 'screenshot', event: 'system:capture-snip' },
  { id: 'system:capture-screenshot', name: 'Full Capture', icon: 'full_capture', event: 'system:capture-screenshot' },
  { id: 'system:capture-record', name: 'Screen Record', icon: 'screen_record', event: 'system:capture-record' },
  { id: 'system:util-task-manager', name: 'Task Manager', icon: 'task_manager', event: 'system:util-task-manager' },
  { id: 'system:util-emoji', name: 'Emoji Picker', icon: 'emoji', event: 'system:util-emoji' },
  { id: 'system:util-clipboard', name: 'Clipboard', icon: 'clipboard_picker', event: 'system:util-clipboard' },
  // 5. Call & Communication
  { id: 'system:mic-mute', name: 'Mic Mute', icon: 'mic_off', event: 'system:mic-mute' },
  // 6. Quick System Toggles
  { id: 'system:toggle-dark-mode', name: 'Dark Mode', icon: 'dark_mode', event: 'system:toggle-dark-mode' },
  { id: 'system:empty-recycle-bin', name: 'Empty Bin', icon: 'delete_bin', event: 'system:empty-recycle-bin' },
];

export interface HydratedDeckSlot {
  slotIndex: number;
  itemType: DeckItemType;
  itemId: string;
  name: string;
  icon: string | null;
  payload: string;
  category?: string | null;
}

export interface HydratedDeckScreen {
  id: string;
  name: string;
  type: 'custom' | 'system';
  orderIndex: number;
  slots: (HydratedDeckSlot | null)[];
}

const SLOTS_PER_SCREEN = 8;
const MAX_SCREENS = 12;

export class DeckScreenService {
  public static getSystemActions(): SystemActionDef[] {
    return SYSTEM_ACTIONS;
  }

  public static seedDefaults(): void {
    try {
      const countRow = db.prepare('SELECT count(*) as count FROM deck_screens').get() as { count: number };
      if (countRow.count > 0) {
        return;
      }

      logger.info('🌱 Seeding default deck screens and migrating existing actions...');

      const apps = db.prepare('SELECT id FROM apps').all() as { id: string }[];
      const websites = db.prepare('SELECT id FROM websites').all() as { id: string }[];
      const workspaces = db.prepare('SELECT id FROM workspaces').all() as { id: string }[];

      const items: { itemType: DeckItemType; itemId: string }[] = [
        ...apps.map(a => ({ itemType: 'app' as const, itemId: a.id })),
        ...websites.map(w => ({ itemType: 'website' as const, itemId: w.id })),
        ...workspaces.map(ws => ({ itemType: 'workspace' as const, itemId: ws.id })),
      ];

      const insertScreen = db.prepare(
        'INSERT INTO deck_screens (id, name, type, order_index) VALUES (?, ?, ?, ?)'
      );
      const insertSlot = db.prepare(
        'INSERT OR REPLACE INTO deck_slots (id, screen_id, slot_index, item_type, item_id) VALUES (?, ?, ?, ?, ?)'
      );

      const tx = db.transaction(() => {
        const customScreenCount = Math.max(1, Math.ceil(items.length / SLOTS_PER_SCREEN));
        let orderIdx = 0;

        for (let s = 0; s < customScreenCount; s++) {
          const screenId = s === 0 ? 'screen-main' : `screen-${crypto.randomUUID().slice(0, 8)}`;
          const screenName = s === 0 ? 'Main Deck' : `Deck ${s + 1}`;
          insertScreen.run(screenId, screenName, 'custom', orderIdx++);

          const slice = items.slice(s * SLOTS_PER_SCREEN, (s + 1) * SLOTS_PER_SCREEN);
          slice.forEach((item, slotIdx) => {
            insertSlot.run(crypto.randomUUID(), screenId, slotIdx, item.itemType, item.itemId);
          });
        }

        // Built-in System Controls screen (seed first 8 essential controls)
        const sysId = 'screen-system';
        insertScreen.run(sysId, 'System Controls', 'system', orderIdx++);
        SYSTEM_ACTIONS.slice(0, SLOTS_PER_SCREEN).forEach((act, slotIdx) => {
          insertSlot.run(crypto.randomUUID(), sysId, slotIdx, 'system_action', act.id);
        });
      });

      tx();
      logger.info('✅ Default deck screens seeded successfully.');
    } catch (error) {
      logger.error('Failed to seed default deck screens:', error);
    }
  }

  public static getHydratedScreens(): HydratedDeckScreen[] {
    const screens = db
      .prepare('SELECT id, name, type, order_index as orderIndex FROM deck_screens ORDER BY order_index ASC, created_at ASC')
      .all() as { id: string; name: string; type: 'custom' | 'system'; orderIndex: number }[];

    const rawSlots = db
      .prepare('SELECT screen_id as screenId, slot_index as slotIndex, item_type as itemType, item_id as itemId FROM deck_slots ORDER BY slot_index ASC')
      .all() as { screenId: string; slotIndex: number; itemType: DeckItemType; itemId: string }[];

    const apps = db
      .prepare('SELECT id, name, icon, executable_path as executablePath, category FROM apps')
      .all() as { id: string; name: string; icon: string | null; executablePath: string; category: string | null }[];
    const websites = WebsiteRegistryService.getAllWebsites();
    const workspaces = WorkspaceService.getAllWorkspaces();

    const appMap = new Map(apps.map(a => [a.id, a]));
    const webMap = new Map(websites.map(w => [w.id, w]));
    const wsMap = new Map(workspaces.map(ws => [ws.id, ws]));
    const sysMap = new Map(SYSTEM_ACTIONS.map(s => [s.id, s]));

    const slotsByScreen = new Map<string, (HydratedDeckSlot | null)[]>();
    for (const sc of screens) {
      slotsByScreen.set(sc.id, Array<HydratedDeckSlot | null>(SLOTS_PER_SCREEN).fill(null));
    }

    for (const slot of rawSlots) {
      const arr = slotsByScreen.get(slot.screenId);
      if (!arr || slot.slotIndex < 0 || slot.slotIndex >= SLOTS_PER_SCREEN) continue;

      if (slot.itemType === 'app') {
        const app = appMap.get(slot.itemId);
        if (!app) continue;
        arr[slot.slotIndex] = {
          slotIndex: slot.slotIndex,
          itemType: 'app',
          itemId: app.id,
          name: app.name,
          icon: app.icon ?? 'rocket',
          payload: app.executablePath,
          category: app.category,
        };
      } else if (slot.itemType === 'website') {
        const web = webMap.get(slot.itemId);
        if (!web) continue;
        arr[slot.slotIndex] = {
          slotIndex: slot.slotIndex,
          itemType: 'website',
          itemId: web.id,
          name: web.name,
          icon: web.icon ?? 'globe',
          payload: web.url,
          category: 'Website',
        };
      } else if (slot.itemType === 'workspace') {
        const ws = wsMap.get(slot.itemId);
        if (!ws) continue;
        arr[slot.slotIndex] = {
          slotIndex: slot.slotIndex,
          itemType: 'workspace',
          itemId: ws.id,
          name: ws.name,
          icon: ws.icon ?? 'code',
          payload: ws.description ?? '',
          category: 'Workflow',
        };
      } else if (slot.itemType === 'system_action') {
        const sys = sysMap.get(slot.itemId);
        if (!sys) continue;
        arr[slot.slotIndex] = {
          slotIndex: slot.slotIndex,
          itemType: 'system_action',
          itemId: sys.id,
          name: sys.name,
          icon: sys.icon,
          payload: sys.event,
          category: 'System',
        };
      }
    }

    return screens.map(sc => ({
      id: sc.id,
      name: sc.name,
      type: sc.type === 'system' ? 'system' : 'custom',
      orderIndex: sc.orderIndex,
      slots: slotsByScreen.get(sc.id) || Array<HydratedDeckSlot | null>(SLOTS_PER_SCREEN).fill(null),
    }));
  }

  public static createScreen(name: string, type: 'custom' | 'system' = 'custom'): HydratedDeckScreen {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Screen name is required');

    const countRow = db.prepare('SELECT count(*) as count FROM deck_screens').get() as { count: number };
    if (countRow.count >= MAX_SCREENS) {
      throw new Error(`Maximum of ${MAX_SCREENS} screens reached`);
    }

    const maxOrder = db.prepare('SELECT COALESCE(MAX(order_index), -1) as maxOrder FROM deck_screens').get() as { maxOrder: number };
    const id = `screen-${crypto.randomUUID().slice(0, 8)}`;
    const nextOrder = maxOrder.maxOrder + 1;

    db.prepare('INSERT INTO deck_screens (id, name, type, order_index) VALUES (?, ?, ?, ?)')
      .run(id, cleanName, type, nextOrder);

    if (type === 'system') {
      const insertSlot = db.prepare(
        'INSERT OR REPLACE INTO deck_slots (id, screen_id, slot_index, item_type, item_id) VALUES (?, ?, ?, ?, ?)'
      );
      SYSTEM_ACTIONS.forEach((act, idx) => {
        insertSlot.run(crypto.randomUUID(), id, idx, 'system_action', act.id);
      });
    }

    logger.info(`🖥️ Created deck screen: ${cleanName} (${id})`);
    const created = this.getHydratedScreens().find(s => s.id === id);
    if (!created) throw new Error('Failed to load created screen');
    return created;
  }

  public static renameScreen(id: string, name: string): void {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Screen name is required');
    const info = db.prepare('UPDATE deck_screens SET name = ? WHERE id = ?').run(cleanName, id);
    if (info.changes === 0) throw new Error('Screen not found');
    logger.info(`✏️ Renamed deck screen ${id} -> ${cleanName}`);
  }

  public static deleteScreen(id: string): void {
    const countRow = db.prepare('SELECT count(*) as count FROM deck_screens').get() as { count: number };
    if (countRow.count <= 1) {
      throw new Error('Cannot delete the last remaining screen');
    }

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM deck_slots WHERE screen_id = ?').run(id);
      const info = db.prepare('DELETE FROM deck_screens WHERE id = ?').run(id);
      if (info.changes === 0) throw new Error('Screen not found');

      // Re-index remaining screens sequentially
      const remaining = db
        .prepare('SELECT id FROM deck_screens ORDER BY order_index ASC, created_at ASC')
        .all() as { id: string }[];
      const updateOrder = db.prepare('UPDATE deck_screens SET order_index = ? WHERE id = ?');
      remaining.forEach((row, idx) => updateOrder.run(idx, row.id));
    });

    tx();
    logger.info(`🗑️ Deleted deck screen: ${id}`);
  }

  public static reorderScreens(orderedIds: string[]): void {
    const tx = db.transaction(() => {
      const updateOrder = db.prepare('UPDATE deck_screens SET order_index = ? WHERE id = ?');
      orderedIds.forEach((id, idx) => {
        updateOrder.run(idx, id);
      });
    });
    tx();
    logger.info(`🔀 Reordered ${orderedIds.length} deck screens`);
  }

  public static assignSlot(screenId: string, slotIndex: number, itemType: DeckItemType, itemId: string): void {
    if (slotIndex < 0 || slotIndex >= SLOTS_PER_SCREEN) {
      throw new Error('Slot index must be between 0 and 7');
    }
    const screen = db.prepare('SELECT id FROM deck_screens WHERE id = ?').get(screenId);
    if (!screen) throw new Error('Screen not found');

    db.prepare(`
      INSERT INTO deck_slots (id, screen_id, slot_index, item_type, item_id)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(screen_id, slot_index) DO UPDATE SET
        item_type = excluded.item_type,
        item_id = excluded.item_id
    `).run(crypto.randomUUID(), screenId, slotIndex, itemType, itemId);

    logger.info(`🧩 Assigned ${itemType}:${itemId} to ${screenId}[${slotIndex}]`);
  }

  public static clearSlot(screenId: string, slotIndex: number): void {
    db.prepare('DELETE FROM deck_slots WHERE screen_id = ? AND slot_index = ?').run(screenId, slotIndex);
    logger.info(`🧹 Cleared slot ${screenId}[${slotIndex}]`);
  }

  public static swapSlots(
    fromScreenId: string,
    fromSlot: number,
    toScreenId: string,
    toSlot: number
  ): void {
    if (
      fromSlot < 0 || fromSlot >= SLOTS_PER_SCREEN ||
      toSlot < 0 || toSlot >= SLOTS_PER_SCREEN
    ) {
      throw new Error('Slot index must be between 0 and 7');
    }
    if (fromScreenId === toScreenId && fromSlot === toSlot) return;

    const tx = db.transaction(() => {
      const a = db
        .prepare('SELECT item_type as itemType, item_id as itemId FROM deck_slots WHERE screen_id = ? AND slot_index = ?')
        .get(fromScreenId, fromSlot) as { itemType: DeckItemType; itemId: string } | undefined;

      const b = db
        .prepare('SELECT item_type as itemType, item_id as itemId FROM deck_slots WHERE screen_id = ? AND slot_index = ?')
        .get(toScreenId, toSlot) as { itemType: DeckItemType; itemId: string } | undefined;

      db.prepare('DELETE FROM deck_slots WHERE screen_id = ? AND slot_index = ?').run(fromScreenId, fromSlot);
      db.prepare('DELETE FROM deck_slots WHERE screen_id = ? AND slot_index = ?').run(toScreenId, toSlot);

      const insert = db.prepare(
        'INSERT INTO deck_slots (id, screen_id, slot_index, item_type, item_id) VALUES (?, ?, ?, ?, ?)'
      );
      if (a) insert.run(crypto.randomUUID(), toScreenId, toSlot, a.itemType, a.itemId);
      if (b) insert.run(crypto.randomUUID(), fromScreenId, fromSlot, b.itemType, b.itemId);
    });

    tx();
    logger.info(`🔁 Swapped ${fromScreenId}[${fromSlot}] <-> ${toScreenId}[${toSlot}]`);
  }

  public static assignToNextOpenSlot(
    itemType: DeckItemType,
    itemId: string,
    preferredScreenId?: string
  ): void {
    // Avoid duplicating an item that is already placed on any screen
    const existing = db
      .prepare('SELECT id FROM deck_slots WHERE item_type = ? AND item_id = ? LIMIT 1')
      .get(itemType, itemId);
    if (existing) return;

    const screens = db
      .prepare('SELECT id, type FROM deck_screens ORDER BY order_index ASC, created_at ASC')
      .all() as { id: string; type: string }[];

    const orderedCandidates: string[] = [];
    if (preferredScreenId && screens.some(s => s.id === preferredScreenId)) {
      orderedCandidates.push(preferredScreenId);
    }
    for (const s of screens) {
      if (s.type === 'custom' && !orderedCandidates.includes(s.id)) {
        orderedCandidates.push(s.id);
      }
    }

    for (const screenId of orderedCandidates) {
      const takenRows = db
        .prepare('SELECT slot_index as slotIndex FROM deck_slots WHERE screen_id = ?')
        .all(screenId) as { slotIndex: number }[];
      const taken = new Set(takenRows.map(r => r.slotIndex));
      for (let i = 0; i < SLOTS_PER_SCREEN; i++) {
        if (!taken.has(i)) {
          this.assignSlot(screenId, i, itemType, itemId);
          return;
        }
      }
    }

    // All custom screens are full — auto-create a new screen if under limit
    const countRow = db.prepare('SELECT count(*) as count FROM deck_screens').get() as { count: number };
    if (countRow.count < MAX_SCREENS) {
      const newScreen = this.createScreen(`Deck ${countRow.count + 1}`, 'custom');
      this.assignSlot(newScreen.id, 0, itemType, itemId);
    }
  }

  public static removeItemFromAllSlots(itemType: DeckItemType, itemId: string): void {
    db.prepare('DELETE FROM deck_slots WHERE item_type = ? AND item_id = ?').run(itemType, itemId);
  }
}
