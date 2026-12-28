import { exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../core/logger/winston';
import { AppRegistryService } from './appRegistryService';

export interface DiscoveredApp {
  name: string;
  executablePath: string;
  icon: string | null;
  category: string;
}

const IGNORED_PROCESS_PATTERNS = [
  'explorer.exe',
  'devdeck',
  'svchost',
  'conhost',
  'runtimebroker',
  'searchhost',
  'searchapp',
  'shellexperiencehost',
  'startmenuexperiencehost',
  'applicationframehost',
  'textinputhost',
  'lockapp',
  'systemsettings',
  'windowsterminal',
  'sihost',
  'taskhostw',
  'dllhost',
  'fontdrvhost',
  'audiodg',
  'wmiprvse',
  'ctfmon',
  'dwm.exe',
  'winlogon',
  'csrss',
  'services.exe',
  'rundll32',
  'regsvr32',
  'msiexec',
  'crashpad',
  'uninstall',
  'updater',
  'iediag',
  'iexplore',
  'javaws',
  'mplayer2',
  'msoadfsb',
  'msoasb',
  'msoxmled',
  'sdxhelper',
  'skypeserver',
  'tabtip',
  'wab.exe',
  'wabmig',
  'nvidia overlay',
  'nvcontainer',
  'nvsphelper',
  'gamebar',
  'widgetservice',
  'widgets.exe',
  '\\windows\\system32\\',
  '\\windows\\syswow64\\',
  '\\windows\\immersivecontrolpanel\\',
  '\\windows\\systemapps\\',
];

function isSystemServiceOrUtility(exePath: string, name: string): boolean {
  const target = `${exePath} ${name}`.toLowerCase();
  return IGNORED_PROCESS_PATTERNS.some((p) => target.includes(p));
}

export class AppDiscoveryService {
  /**
   * Discovers currently running applications with window titles
   */
  public static async getRunningApps(): Promise<DiscoveredApp[]> {
    return new Promise((resolve) => {
      // Query processes that have a main window title
      const psCommand = `Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object ProcessName, Path | ConvertTo-Json -Compress`;
      const fullCmd = `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psCommand.replace(/"/g, '\\"')}"`;

      exec(fullCmd, { maxBuffer: 1024 * 1024 * 10 }, async (error, stdout) => {
        if (error || !stdout) {
          logger.error('Failed to query running processes:', error);
          return resolve([]);
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const runningApps: DiscoveredApp[] = [];

          for (const proc of list) {
            if (proc.Path && fs.existsSync(proc.Path)) {
              // Exclude duplicate paths, explorer, host processes, or this agent itself
              const lowerPath = proc.Path.toLowerCase();
              if (
                isSystemServiceOrUtility(proc.Path, proc.ProcessName || '') ||
                runningApps.some(app => app.executablePath.toLowerCase() === lowerPath)
              ) {
                continue;
              }

              runningApps.push({
                name: proc.ProcessName,
                executablePath: proc.Path,
                icon: null,
                category: 'Running Process',
              });
            }
          }

          if (runningApps.length > 0) {
            const icons = await AppRegistryService.extractExeIconsBatch(
              runningApps.map(app => app.executablePath)
            );
            for (const app of runningApps) {
              app.icon = icons[app.executablePath.toLowerCase()] || null;
            }
          }
          resolve(runningApps);
        } catch (err) {
          logger.error('Failed to parse running processes JSON:', err);
          resolve([]);
        }
      });
    });
  }

  /**
   * Discovers installed applications from Windows Registry
   */
  public static async getInstalledApps(): Promise<DiscoveredApp[]> {
    return new Promise((resolve) => {
      // Query registry keys for App Paths
      const psCommand = `Get-ItemProperty -Path 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\*', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\*' -ErrorAction SilentlyContinue | ForEach-Object { [PSCustomObject]@{ Name = $_.PSChildName; Path = $_.'(default)' } } | ConvertTo-Json -Compress`;
      const fullCmd = `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psCommand.replace(/"/g, '\\"')}"`;

      exec(fullCmd, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout) => {
        if (error || !stdout) {
          logger.error('Failed to query installed registry apps:', error);
          return resolve([]);
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const installedApps: DiscoveredApp[] = [];

          for (const item of list) {
            if (item.Path && fs.existsSync(item.Path)) {
              const lowerPath = item.Path.toLowerCase();
              if (
                !lowerPath.endsWith('.exe') ||
                isSystemServiceOrUtility(item.Path, item.Name || '') ||
                installedApps.some(app => app.executablePath.toLowerCase() === lowerPath)
              ) {
                continue;
              }

              const rawName = item.Name.replace('.exe', '');
              const friendlyName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

              installedApps.push({
                name: friendlyName,
                executablePath: item.Path,
                icon: null, // Lazy-loaded or extracted on selection to keep query fast
                category: 'Installed System App',
              });
            }
          }
          resolve(installedApps);
        } catch (err) {
          logger.error('Failed to parse installed apps JSON:', err);
          resolve([]);
        }
      });
    });
  }
}
