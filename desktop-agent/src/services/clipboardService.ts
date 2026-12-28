import { ChildProcess, exec, spawn } from 'child_process';
import { logger } from '../core/logger/winston';
import { Server } from 'socket.io';

export interface ClipboardItem {
  id: string;
  content: string;
  source: 'mobile' | 'desktop';
  timestamp: number;
}

interface ElectronClipboard {
  readText: () => string;
  writeText: (text: string) => void;
}

function getElectronClipboard(): ElectronClipboard | null {
  try {
    // Only available when running inside Electron main process
    const electron = require('electron');
    if (electron && electron.clipboard && typeof electron.clipboard.readText === 'function') {
      return electron.clipboard as ElectronClipboard;
    }
  } catch {
    // Running in standalone Node.js mode
  }
  return null;
}

export class ClipboardService {
  private static readonly MAX_CLIPBOARD_BYTES = 64 * 1024; // 64 KB cap per entry
  private static readonly MAX_HISTORY_ITEMS = 25;
  private static readonly ELECTRON_POLL_MS = 750;
  private static readonly FALLBACK_POLL_MS = 2500;

  private static ioServer: Server | null = null;
  private static lastContent: string = '';
  private static lastPhoneContent: string = '';
  private static lastDesktopContent: string = '';
  private static history: ClipboardItem[] = [];
  private static pollInterval: NodeJS.Timeout | null = null;
  private static isPolling: boolean = false;
  private static activePollProcess: ChildProcess | null = null;

  private static sanitizeContent(content: string): string {
    if (!content) return '';
    if (content.length <= this.MAX_CLIPBOARD_BYTES) {
      return content;
    }
    return content.slice(0, this.MAX_CLIPBOARD_BYTES);
  }

  public static init(io: Server): void {
    this.ioServer = io;
    this.paste((error, content) => {
      if (error) {
        logger.warn('Failed to initialize clipboard content:', error);
        this.lastContent = '';
      } else {
        const sanitized = this.sanitizeContent(content || '');
        this.lastContent = sanitized;
        this.lastDesktopContent = sanitized;
        if (sanitized.trim() !== '') {
          this.addToHistory(sanitized, 'desktop');
        }
      }
      this.startPolling();
    });
  }

  public static getState() {
    return {
      lastContent: this.lastContent,
      lastPhoneContent: this.lastPhoneContent,
      lastDesktopContent: this.lastDesktopContent,
      history: this.history,
    };
  }

  public static clearHistory(): void {
    this.history = [];
  }

  private static addToHistory(content: string, source: 'mobile' | 'desktop'): void {
    const sanitized = this.sanitizeContent(content);
    if (!sanitized || sanitized.trim() === '') return;

    // Avoid immediate duplicate at top of history
    if (this.history.length > 0 && this.history[0].content === sanitized) {
      this.history[0].timestamp = Date.now();
      return;
    }

    const item: ClipboardItem = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      content: sanitized,
      source,
      timestamp: Date.now(),
    };

    this.history.unshift(item);
    if (this.history.length > this.MAX_HISTORY_ITEMS) {
      this.history.pop();
    }
  }

  private static paste(callback: (error: any, content: string) => void): void {
    // Fast zero-overhead native path when running inside Electron
    const nativeClipboard = getElectronClipboard();
    if (nativeClipboard) {
      try {
        callback(null, this.sanitizeContent(nativeClipboard.readText() || ''));
      } catch (err) {
        callback(err, '');
      }
      return;
    }

    // Fallback for standalone Node.js mode: single bounded PowerShell call
    const cmd = `powershell.exe -NoProfile -NonInteractive -Command "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard"`;
    this.activePollProcess = exec(
      cmd,
      {
        encoding: 'utf8',
        timeout: 5000,
        maxBuffer: 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout) => {
        this.activePollProcess = null;
        if (error) {
          callback(error, '');
        } else {
          const content = stdout.replace(/\r\n$/, '').replace(/\n$/, '');
          callback(null, this.sanitizeContent(content));
        }
      }
    );
  }

  public static copy(content: string, callback?: (error: any) => void): void {
    const sanitized = this.sanitizeContent(content);
    const nativeClipboard = getElectronClipboard();
    if (nativeClipboard) {
      try {
        nativeClipboard.writeText(sanitized);
        if (callback) callback(null);
      } catch (err) {
        if (callback) callback(err);
      }
      return;
    }

    // Fallback for standalone Node.js mode
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; $content = [Console]::In.ReadToEnd(); Set-Clipboard -Value $content',
      ],
      { windowsHide: true }
    );

    let err = '';
    child.stderr.on('data', (data) => {
      err += data.toString();
    });

    child.on('close', (code) => {
      if (callback) {
        if (code !== 0) {
          callback(new Error(err || `Exit code ${code}`));
        } else {
          callback(null);
        }
      }
    });

    child.on('error', (spawnErr) => {
      if (callback) callback(spawnErr);
    });

    child.stdin.write(sanitized);
    child.stdin.end();
  }

  public static startPolling(): void {
    this.stopPolling();

    const intervalMs = getElectronClipboard() ? this.ELECTRON_POLL_MS : this.FALLBACK_POLL_MS;

    this.pollInterval = setInterval(() => {
      // Overlap guard: never spawn a new poll while a previous one is still running
      if (this.isPolling) return;
      this.isPolling = true;

      this.paste((error, currentContent) => {
        this.isPolling = false;
        if (error) return;

        if (currentContent !== this.lastContent && currentContent.trim() !== '') {
          this.lastContent = currentContent;
          this.lastDesktopContent = currentContent;
          this.addToHistory(currentContent, 'desktop');
          logger.info(`📋 Clipboard change detected on desktop: "${currentContent.substring(0, 30)}..."`);

          // Broadcast to all authenticated clients (mobile + local GUI)
          if (this.ioServer) {
            this.ioServer.emit('clipboard:sync', {
              content: currentContent,
              source: 'desktop',
              timestamp: Date.now(),
            });
          }
        }
      });
    }, intervalMs);
  }

  public static handleMobileSync(content: string): void {
    const sanitized = this.sanitizeContent(content);
    if (sanitized === this.lastContent) return;

    this.lastContent = sanitized;
    this.lastPhoneContent = sanitized;
    this.addToHistory(sanitized, 'mobile');

    this.copy(sanitized, (error) => {
      if (error) {
        logger.error('Failed to write clipboard to system:', error);
      } else {
        logger.info(`📋 Clipboard synced from mobile to desktop: "${sanitized.substring(0, 30)}..."`);
      }
    });
  }

  public static sendToMobile(content: string): void {
    const sanitized = this.sanitizeContent(content);
    if (!sanitized || sanitized.trim() === '') return;

    this.lastContent = sanitized;
    this.lastDesktopContent = sanitized;
    this.addToHistory(sanitized, 'desktop');

    // Write to PC OS clipboard
    this.copy(sanitized);

    // Broadcast to mobile devices and local GUI
    if (this.ioServer) {
      this.ioServer.emit('clipboard:sync', {
        content: sanitized,
        source: 'desktop',
        timestamp: Date.now(),
      });
    }
  }

  public static stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    if (this.activePollProcess) {
      try {
        this.activePollProcess.kill();
      } catch {
        // Ignore already-exited process
      }
      this.activePollProcess = null;
    }
    this.isPolling = false;
  }
}
