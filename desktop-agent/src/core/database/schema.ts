export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS trusted_devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    paired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_connected_at DATETIME,
    token_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS apps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT,
    executable_path TEXT NOT NULL,
    category TEXT
);

CREATE TABLE IF NOT EXISTS websites (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    icon TEXT
);

CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT,
    description TEXT
);

CREATE TABLE IF NOT EXISTS workspace_actions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    action_type TEXT NOT NULL,
    payload TEXT NOT NULL,
    sequence_order INTEGER NOT NULL,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gestures (
    id TEXT PRIMARY KEY,
    gesture_type TEXT UNIQUE NOT NULL,
    action_type TEXT NOT NULL,
    payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clipboard_history (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    source TEXT NOT NULL,
    timestamp INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deck_screens (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'custom',
    order_index INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS deck_slots (
    id TEXT PRIMARY KEY,
    screen_id TEXT NOT NULL,
    slot_index INTEGER NOT NULL,
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    UNIQUE(screen_id, slot_index),
    FOREIGN KEY (screen_id) REFERENCES deck_screens(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS icon_cache (
    exe_path TEXT PRIMARY KEY,
    mtime_ms INTEGER NOT NULL DEFAULT 0,
    icon_data TEXT NOT NULL
);
`;
