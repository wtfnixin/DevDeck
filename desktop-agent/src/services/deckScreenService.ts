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
  vkCodes?: number[];
}

export interface PlatformTemplateDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  accent: string;
  actions: SystemActionDef[];
}

// Win32 VK helper constants for clean template definitions
const VK = {
  CTRL: 17, SHIFT: 16, ALT: 18, WIN: 91, ESC: 27, SPACE: 32,
  F1: 112, F2: 113, F3: 114, F4: 115, F5: 116, F6: 117, F7: 118, F8: 119, F9: 120, F10: 121,
  OEM_3: 192, // backtick `
  A: 65, B: 66, C: 67, D: 68, E: 69, F: 70, G: 71, H: 72, I: 73,
  K: 75, L: 76, M: 77, O: 79, P: 80, Q: 81, R: 82, S: 83, T: 84,
  U: 85, V: 86, W: 87, Y: 89,
};

export const PLATFORM_TEMPLATES: PlatformTemplateDef[] = [
  {
    id: 'gmeet',
    name: 'Google Meet',
    description: 'Mic, camera, hand, captions, chat & leave',
    icon: 'video_call',
    accent: '#22c55e',
    actions: [
      { id: 'tpl:gmeet:mic', name: 'Mute Mic', icon: 'mic_off', event: 'tpl:gmeet:mic', vkCodes: [VK.CTRL, VK.D] },
      { id: 'tpl:gmeet:cam', name: 'Camera', icon: 'videocam', event: 'tpl:gmeet:cam', vkCodes: [VK.CTRL, VK.E] },
      { id: 'tpl:gmeet:hand', name: 'Raise Hand', icon: 'hand', event: 'tpl:gmeet:hand', vkCodes: [VK.CTRL, VK.ALT, VK.H] },
      { id: 'tpl:gmeet:captions', name: 'Captions', icon: 'captions', event: 'tpl:gmeet:captions', vkCodes: [VK.C] },
      { id: 'tpl:gmeet:chat', name: 'Chat', icon: 'chat', event: 'tpl:gmeet:chat', vkCodes: [VK.CTRL, VK.ALT, VK.C] },
      { id: 'tpl:gmeet:people', name: 'People', icon: 'people', event: 'tpl:gmeet:people', vkCodes: [VK.CTRL, VK.ALT, VK.P] },
      { id: 'tpl:gmeet:push', name: 'Push Talk', icon: 'mic_on', event: 'tpl:gmeet:push', vkCodes: [VK.SPACE] },
      { id: 'tpl:gmeet:leave', name: 'Leave Call', icon: 'call_end', event: 'tpl:gmeet:leave', vkCodes: [VK.CTRL, VK.W] },
    ],
  },
  {
    id: 'zoom',
    name: 'Zoom',
    description: 'Mute, video, share screen, record & leave',
    icon: 'zoom',
    accent: '#3b82f6',
    actions: [
      { id: 'tpl:zoom:mute', name: 'Mute', icon: 'mic_off', event: 'tpl:zoom:mute', vkCodes: [VK.ALT, VK.A] },
      { id: 'tpl:zoom:video', name: 'Video', icon: 'videocam', event: 'tpl:zoom:video', vkCodes: [VK.ALT, VK.V] },
      { id: 'tpl:zoom:hand', name: 'Raise Hand', icon: 'hand', event: 'tpl:zoom:hand', vkCodes: [VK.ALT, VK.Y] },
      { id: 'tpl:zoom:people', name: 'Participants', icon: 'people', event: 'tpl:zoom:people', vkCodes: [VK.ALT, VK.U] },
      { id: 'tpl:zoom:chat', name: 'Chat', icon: 'chat', event: 'tpl:zoom:chat', vkCodes: [VK.ALT, VK.H] },
      { id: 'tpl:zoom:share', name: 'Share Screen', icon: 'share_screen', event: 'tpl:zoom:share', vkCodes: [VK.ALT, VK.S] },
      { id: 'tpl:zoom:record', name: 'Record', icon: 'screen_record', event: 'tpl:zoom:record', vkCodes: [VK.ALT, VK.R] },
      { id: 'tpl:zoom:leave', name: 'Leave', icon: 'call_end', event: 'tpl:zoom:leave', vkCodes: [VK.ALT, VK.Q] },
    ],
  },
  {
    id: 'discord',
    name: 'Discord',
    description: 'Mute, deafen, quick switch, inbox & pins',
    icon: 'discord',
    accent: '#6366f1',
    actions: [
      { id: 'tpl:discord:mute', name: 'Mute', icon: 'mic_off', event: 'tpl:discord:mute', vkCodes: [VK.CTRL, VK.SHIFT, VK.M] },
      { id: 'tpl:discord:deafen', name: 'Deafen', icon: 'headset_off', event: 'tpl:discord:deafen', vkCodes: [VK.CTRL, VK.SHIFT, VK.D] },
      { id: 'tpl:discord:switch', name: 'Quick Switch', icon: 'search', event: 'tpl:discord:switch', vkCodes: [VK.CTRL, VK.K] },
      { id: 'tpl:discord:search', name: 'Search', icon: 'search', event: 'tpl:discord:search', vkCodes: [VK.CTRL, VK.F] },
      { id: 'tpl:discord:inbox', name: 'Inbox', icon: 'inbox', event: 'tpl:discord:inbox', vkCodes: [VK.CTRL, VK.I] },
      { id: 'tpl:discord:read', name: 'Mark Read', icon: 'check_all', event: 'tpl:discord:read', vkCodes: [VK.SHIFT, VK.ESC] },
      { id: 'tpl:discord:pins', name: 'Pins', icon: 'pin', event: 'tpl:discord:pins', vkCodes: [VK.CTRL, VK.P] },
      { id: 'tpl:discord:gif', name: 'GIF Picker', icon: 'emoji', event: 'tpl:discord:gif', vkCodes: [VK.CTRL, VK.G] },
    ],
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    description: 'Mute, camera, hand, share tray & leave',
    icon: 'teams',
    accent: '#8b5cf6',
    actions: [
      { id: 'tpl:teams:mute', name: 'Mute', icon: 'mic_off', event: 'tpl:teams:mute', vkCodes: [VK.CTRL, VK.SHIFT, VK.M] },
      { id: 'tpl:teams:cam', name: 'Camera', icon: 'videocam', event: 'tpl:teams:cam', vkCodes: [VK.CTRL, VK.SHIFT, VK.O] },
      { id: 'tpl:teams:hand', name: 'Raise Hand', icon: 'hand', event: 'tpl:teams:hand', vkCodes: [VK.CTRL, VK.SHIFT, VK.K] },
      { id: 'tpl:teams:share', name: 'Share Tray', icon: 'share_screen', event: 'tpl:teams:share', vkCodes: [VK.CTRL, VK.SHIFT, VK.E] },
      { id: 'tpl:teams:bg', name: 'BG Blur', icon: 'blur', event: 'tpl:teams:bg', vkCodes: [VK.CTRL, VK.SHIFT, VK.P] },
      { id: 'tpl:teams:accept', name: 'Accept Call', icon: 'call', event: 'tpl:teams:accept', vkCodes: [VK.CTRL, VK.SHIFT, VK.A] },
      { id: 'tpl:teams:chat', name: 'Search', icon: 'search', event: 'tpl:teams:chat', vkCodes: [VK.CTRL, VK.E] },
      { id: 'tpl:teams:leave', name: 'Leave', icon: 'call_end', event: 'tpl:teams:leave', vkCodes: [VK.CTRL, VK.SHIFT, VK.H] },
    ],
  },
  {
    id: 'obs',
    name: 'OBS Studio',
    description: 'Stream, record, pause, replay & audio mute',
    icon: 'obs',
    accent: '#ec4899',
    actions: [
      { id: 'tpl:obs:stream', name: 'Stream', icon: 'broadcast', event: 'tpl:obs:stream', vkCodes: [VK.CTRL, VK.ALT, VK.F1] },
      { id: 'tpl:obs:record', name: 'Record', icon: 'screen_record', event: 'tpl:obs:record', vkCodes: [VK.CTRL, VK.ALT, VK.F2] },
      { id: 'tpl:obs:pause', name: 'Pause Rec', icon: 'play_pause', event: 'tpl:obs:pause', vkCodes: [VK.CTRL, VK.ALT, VK.F3] },
      { id: 'tpl:obs:studio', name: 'Studio Mode', icon: 'layers', event: 'tpl:obs:studio', vkCodes: [VK.CTRL, VK.ALT, VK.F4] },
      { id: 'tpl:obs:replay', name: 'Save Replay', icon: 'restart', event: 'tpl:obs:replay', vkCodes: [VK.CTRL, VK.ALT, VK.F5] },
      { id: 'tpl:obs:transition', name: 'Transition', icon: 'swap', event: 'tpl:obs:transition', vkCodes: [VK.CTRL, VK.ALT, VK.F6] },
      { id: 'tpl:obs:desktop', name: 'Mute Audio', icon: 'volume_off', event: 'system:volume-mute' },
      { id: 'tpl:obs:mic', name: 'Mute Mic', icon: 'mic_off', event: 'system:mic-mute' },
    ],
  },
  {
    id: 'vscode',
    name: 'VS Code',
    description: 'Palette, terminal, quick open, debug & format',
    icon: 'code',
    accent: '#0ea5e9',
    actions: [
      { id: 'tpl:vscode:palette', name: 'Palette', icon: 'terminal', event: 'tpl:vscode:palette', vkCodes: [VK.CTRL, VK.SHIFT, VK.P] },
      { id: 'tpl:vscode:open', name: 'Quick Open', icon: 'search', event: 'tpl:vscode:open', vkCodes: [VK.CTRL, VK.P] },
      { id: 'tpl:vscode:terminal', name: 'Terminal', icon: 'terminal', event: 'tpl:vscode:terminal', vkCodes: [VK.CTRL, VK.OEM_3] },
      { id: 'tpl:vscode:search', name: 'Find All', icon: 'search', event: 'tpl:vscode:search', vkCodes: [VK.CTRL, VK.SHIFT, VK.F] },
      { id: 'tpl:vscode:sidebar', name: 'Sidebar', icon: 'layers', event: 'tpl:vscode:sidebar', vkCodes: [VK.CTRL, VK.B] },
      { id: 'tpl:vscode:save', name: 'Save', icon: 'save', event: 'tpl:vscode:save', vkCodes: [VK.CTRL, VK.S] },
      { id: 'tpl:vscode:debug', name: 'Run / Debug', icon: 'play_pause', event: 'tpl:vscode:debug', vkCodes: [VK.F5] },
      { id: 'tpl:vscode:format', name: 'Format', icon: 'wand', event: 'tpl:vscode:format', vkCodes: [VK.SHIFT, VK.ALT, VK.F] },
    ],
  },
  {
    id: 'spotify',
    name: 'Spotify & Media',
    description: 'Playback, volume, mute, like & search',
    icon: 'music',
    accent: '#10b981',
    actions: [
      { id: 'system:media-play-pause', name: 'Play / Pause', icon: 'play_pause', event: 'system:media-play-pause' },
      { id: 'system:media-prev', name: 'Prev Track', icon: 'skip_previous', event: 'system:media-prev' },
      { id: 'system:media-next', name: 'Next Track', icon: 'skip_next', event: 'system:media-next' },
      { id: 'system:volume-up', name: 'Volume Up', icon: 'volume_up', event: 'system:volume-up' },
      { id: 'system:volume-down', name: 'Volume Down', icon: 'volume_down', event: 'system:volume-down' },
      { id: 'system:volume-mute', name: 'Mute', icon: 'volume_off', event: 'system:volume-mute' },
      { id: 'tpl:spotify:like', name: 'Like Song', icon: 'heart', event: 'tpl:spotify:like', vkCodes: [VK.ALT, VK.SHIFT, VK.B] },
      { id: 'tpl:spotify:search', name: 'Search', icon: 'search', event: 'tpl:spotify:search', vkCodes: [VK.CTRL, VK.L] },
    ],
  },
];

export const TEMPLATE_ACTIONS: SystemActionDef[] = PLATFORM_TEMPLATES.flatMap((t) =>
  t.actions.filter((a) => a.id.startsWith('tpl:'))
);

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

  public static getPlatformTemplates(): Array<Omit<PlatformTemplateDef, 'actions'> & { count: number }> {
    return PLATFORM_TEMPLATES.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      icon: t.icon,
      accent: t.accent,
      count: t.actions.length,
    }));
  }

  public static createScreenFromTemplate(templateId: string): HydratedDeckScreen {
    const template = PLATFORM_TEMPLATES.find((t) => t.id === templateId);
    if (!template) throw new Error(`Unknown platform template: ${templateId}`);

    const countRow = db.prepare('SELECT count(*) as count FROM deck_screens').get() as { count: number };
    if (countRow.count >= MAX_SCREENS) {
      throw new Error(`Maximum of ${MAX_SCREENS} screens reached`);
    }

    const maxOrder = db.prepare('SELECT COALESCE(MAX(order_index), -1) as maxOrder FROM deck_screens').get() as { maxOrder: number };
    const id = `screen-${crypto.randomUUID().slice(0, 8)}`;
    const nextOrder = maxOrder.maxOrder + 1;

    const insertScreen = db.prepare('INSERT INTO deck_screens (id, name, type, order_index) VALUES (?, ?, ?, ?)');
    const insertSlot = db.prepare(
      'INSERT OR REPLACE INTO deck_slots (id, screen_id, slot_index, item_type, item_id) VALUES (?, ?, ?, ?, ?)'
    );

    const tx = db.transaction(() => {
      insertScreen.run(id, template.name, 'custom', nextOrder);
      template.actions.slice(0, SLOTS_PER_SCREEN).forEach((act, idx) => {
        insertSlot.run(crypto.randomUUID(), id, idx, 'system_action', act.id);
      });
    });
    tx();

    logger.info(`✨ Created deck screen from template "${template.name}" (${id})`);
    const created = this.getHydratedScreens().find((s) => s.id === id);
    if (!created) throw new Error('Failed to load created template screen');
    return created;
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
    const sysMap = new Map([...SYSTEM_ACTIONS, ...TEMPLATE_ACTIONS].map(s => [s.id, s]));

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
