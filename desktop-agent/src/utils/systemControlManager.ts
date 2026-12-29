import { execFile } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { logger } from '../core/logger/winston';

/**
 * Lightweight native system control runner.
 * Spawns a tiny precompiled helper (system-control.exe) that executes
 * immediately and exits with 0 MB resident memory overhead.
 */
export class SystemControlManager {
  private static binaryPath: string | null = null;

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

    execFile(binary, args, { windowsHide: true, timeout: 5000 }, (err, stdout) => {
      if (err) {
        logger.error(`system-control.exe ${args.join(' ')} failed:`, err);
        cb({ success: false, error: err.message });
        return;
      }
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
