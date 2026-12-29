import { ChildProcess, execFile, spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { logger } from '../core/logger/winston';

/**
 * Low-latency native system control runner.
 * Keeps a single tiny persistent helper process (system-control.exe daemon, ~2-3 MB)
 * for instant (<5ms) execution instead of spawning a new process on every tap.
 */
export class SystemControlManager {
  private static binaryPath: string | null = null;
  private static daemon: ChildProcess | null = null;
  private static daemonBuffer = '';
  private static nextReqId = 1;
  private static pending = new Map<number, { start: number; label: string; cb: (res: any) => void; timer: NodeJS.Timeout }>();

  private static getBinaryPath(): string | null {
    if (this.binaryPath && fs.existsSync(this.binaryPath)) {
      return this.binaryPath;
    }

    const resources = (process as any).resourcesPath;
    const candidatePaths = [
      path.join(path.dirname(process.execPath), 'system-control.exe'),
      path.join(path.dirname(process.execPath), 'bin/system-control.exe'),
      ...(resources
        ? [
            path.join(resources, 'bin/system-control.exe'),
            path.join(resources, 'system-control.exe'),
            path.join(resources, '../bin/system-control.exe'),
          ]
        : []),
      path.join(__dirname, '../../bin/system-control.exe'),
      path.join(process.cwd(), 'bin/system-control.exe'),
      path.join(__dirname, '../bin/system-control.exe'),
      path.join(process.cwd(), 'desktop-agent/bin/system-control.exe'),
      path.join(__dirname, '../../build/system-control.exe'),
      path.join(process.cwd(), 'build/system-control.exe'),
    ];

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        this.binaryPath = p;
        return p;
      }
    }

    return null;
  }

  private static ensureDaemon(binary: string): ChildProcess | null {
    if (this.daemon && !this.daemon.killed && this.daemon.stdin && this.daemon.stdin.writable) {
      return this.daemon;
    }

    try {
      const child = spawn(binary, ['daemon'], {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      });

      this.daemonBuffer = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        this.daemonBuffer += chunk;
        let idx: number;
        while ((idx = this.daemonBuffer.indexOf('\n')) >= 0) {
          const line = this.daemonBuffer.slice(0, idx).trim();
          this.daemonBuffer = this.daemonBuffer.slice(idx + 1);
          if (!line) continue;

          const parts = line.split('\t');
          const id = parseInt(parts[0], 10);
          const code = parseInt(parts[1] || '1', 10);
          const output = parts.slice(2).join('\t').trim();
          const entry = this.pending.get(id);
          if (!entry) continue;

          this.pending.delete(id);
          clearTimeout(entry.timer);
          const elapsed = Date.now() - entry.start;
          if (code !== 0) {
            logger.error(`system-control daemon ${entry.label} failed (${elapsed}ms, code ${code})${output ? `: ${output}` : ''}`);
            entry.cb({ success: false, error: output || `Exit code ${code}` });
          } else {
            logger.info(`⚡ system-control ${entry.label} OK in ${elapsed}ms${output ? ` (${output})` : ''}`);
            entry.cb({ success: true, output });
          }
        }
      });

      const cleanup = () => {
        if (this.daemon === child) this.daemon = null;
        for (const [, entry] of this.pending) {
          clearTimeout(entry.timer);
          entry.cb({ success: false, error: 'System control helper exited' });
        }
        this.pending.clear();
      };

      child.on('exit', cleanup);
      child.on('error', cleanup);

      this.daemon = child;
      return child;
    } catch (err) {
      logger.warn('Failed to start system-control daemon, using one-shot fallback:', err);
      return null;
    }
  }

  public static shutdown(): void {
    if (this.daemon) {
      try {
        this.daemon.stdin?.end();
        this.daemon.kill();
      } catch {
        // ignore
      }
      this.daemon = null;
    }
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
    }
    this.pending.clear();
  }

  private static runHelper(args: string[], callback?: (res: any) => void): void {
    const cb = (res: any) => {
      if (typeof callback === 'function') callback(res);
    };

    if (process.platform !== 'win32') {
      cb({ success: false, error: 'System control is currently supported on Windows.' });
      return;
    }

    const binary = this.getBinaryPath();
    if (!binary) {
      logger.warn('system-control.exe binary not found.');
      cb({ success: false, error: 'Native system-control helper not found.' });
      return;
    }

    const label = args.join(' ');
    const start = Date.now();
    const daemon = this.ensureDaemon(binary);

    if (daemon && daemon.stdin && daemon.stdin.writable) {
      const id = this.nextReqId++;
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) {
          logger.error(`system-control daemon timeout for ${label}`);
          cb({ success: false, error: 'Timeout' });
        }
      }, 5000);

      this.pending.set(id, { start, label, cb, timer });
      try {
        daemon.stdin.write(`${id}\t${label}\n`);
        return;
      } catch {
        this.pending.delete(id);
        clearTimeout(timer);
      }
    }

    // One-shot fallback if daemon pipe is unavailable
    execFile(binary, args, { windowsHide: true, timeout: 5000 }, (err, stdout, stderr) => {
      const elapsed = Date.now() - start;
      if (err) {
        logger.error(`system-control.exe ${label} failed (${elapsed}ms): ${err.message}${stderr ? ` | ${stderr.trim()}` : ''}`);
        cb({ success: false, error: err.message });
        return;
      }
      logger.info(`⚡ system-control.exe ${label} OK in ${elapsed}ms${stdout.trim() ? ` (${stdout.trim()})` : ''}`);
      cb({ success: true, output: stdout.trim() });
    });
  }

  // Generic hotkey runner for platform screen templates (0 MB resident)
  public static sendHotkey(vkCodes: number[], cb?: (res: any) => void): void {
    if (!Array.isArray(vkCodes) || vkCodes.length === 0) {
      if (typeof cb === 'function') cb({ success: false, error: 'Missing hotkey VK codes.' });
      return;
    }
    this.runHelper(['hotkey', ...vkCodes.map((vk) => String(vk))], cb);
  }

  // 1. Media Playback (Win32 VK_MEDIA_* codes)
  public static mediaPlayPause(cb?: (res: any) => void): void {
    this.runHelper(['media', '179'], cb);
  }
  public static mediaNext(cb?: (res: any) => void): void {
    this.runHelper(['media', '176'], cb);
  }
  public static mediaPrev(cb?: (res: any) => void): void {
    this.runHelper(['media', '177'], cb);
  }
  public static mediaStop(cb?: (res: any) => void): void {
    this.runHelper(['media', '178'], cb);
  }

  // 2. Power & Session
  public static lockPC(cb?: (res: any) => void): void {
    this.runHelper(['lock'], cb);
  }
  public static sleepPC(cb?: (res: any) => void): void {
    this.runHelper(['sleep'], cb);
  }
  public static displayOff(cb?: (res: any) => void): void {
    this.runHelper(['display-off'], cb);
  }
  public static restartPC(cb?: (res: any) => void): void {
    execFile('shutdown', ['/r', '/t', '0'], { windowsHide: true }, (err) => {
      if (typeof cb === 'function') cb(err ? { success: false, error: err.message } : { success: true });
    });
  }
  public static shutdownPC(cb?: (res: any) => void): void {
    execFile('shutdown', ['/s', '/t', '0'], { windowsHide: true }, (err) => {
      if (typeof cb === 'function') cb(err ? { success: false, error: err.message } : { success: true });
    });
  }

  // 4. Screen Capture & Utilities (Win32 VK codes)
  public static snippingTool(cb?: (res: any) => void): void {
    // Win (91) + Shift (16) + S (83)
    this.runHelper(['hotkey', '91', '16', '83'], cb);
  }
  public static fullScreenshot(cb?: (res: any) => void): void {
    // Win (91) + PrtScn (44)
    this.runHelper(['hotkey', '91', '44'], cb);
  }
  public static screenRecord(cb?: (res: any) => void): void {
    // Win (91) + Alt (18) + R (82)
    this.runHelper(['hotkey', '91', '18', '82'], cb);
  }
  public static taskManager(cb?: (res: any) => void): void {
    // Ctrl (17) + Shift (16) + Esc (27)
    this.runHelper(['hotkey', '17', '16', '27'], cb);
  }
  public static emojiPicker(cb?: (res: any) => void): void {
    // Win (91) + Period (190)
    this.runHelper(['hotkey', '91', '190'], cb);
  }
  public static clipboardPicker(cb?: (res: any) => void): void {
    // Win (91) + V (86)
    this.runHelper(['hotkey', '91', '86'], cb);
  }

  // 5. Call & Communication
  public static toggleMicMute(cb?: (res: any) => void): void {
    this.runHelper(['mic-mute'], cb);
  }

  // 6. Quick System Toggles
  public static toggleDarkMode(cb?: (res: any) => void): void {
    this.runHelper(['dark-mode'], cb);
  }
  public static emptyRecycleBin(cb?: (res: any) => void): void {
    this.runHelper(['empty-bin'], cb);
  }
}
