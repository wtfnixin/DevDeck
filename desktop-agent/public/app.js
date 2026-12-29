// ==========================================================================
// DevDeck Agent Dashboard - Frontend Logic
// Tabbed Navigation, QR Code Resolver, Drag & Drop & Full Deck Apps Grid
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  // --- Check Electron Environment ---
  let ipcRenderer = null;
  try {
    if (window.require) {
      const electron = window.require('electron');
      ipcRenderer = electron.ipcRenderer;
    }
  } catch (e) {
    // Plain browser mode
  }

  // --- State ---
  let socket = null;
  let allApps = [];
  let allWebsites = [];
  let allWorkspaces = [];
  let deckScreens = [];
  let deckSystemActions = [];
  let deckTemplates = [];
  let activeDeckScreenId = null;
  let selectedSlotIndex = null;
  let activePaletteType = 'app';
  let draggedSlot = null;
  let draggedPaletteItem = null;
  let draggedScreenId = null;
  let deckPaletteSearchQuery = '';
  let allDevices = [];
  let logHistory = [];
  let activeCategory = 'Developer';
  let activeLogLevel = 'ALL';
  let autoScroll = true;
  let appSearchQuery = '';
  let currentPairingToken = 'a8f4...e9';
  let currentHostIp = '192.168.1.105:8081';
  let isTokenRevealed = false;
  let detectedIps = [];
  let latestPhoneClipboard = '';
  let clipboardHistory = [];

  // --- DOM Elements: Navigation & Views ---
  const navItems = document.querySelectorAll('.nav-item');
  const pageViews = document.querySelectorAll('.page-view');
  const pairingViewAllLogsBtn = document.getElementById('pairing-view-all-logs-btn');

  // --- DOM Elements: Window & Topbar ---
  const winMinBtn = document.getElementById('win-min-btn');
  const winMaxBtn = document.getElementById('win-max-btn');
  const winCloseBtn = document.getElementById('win-close-btn');
  const topStatusText = document.getElementById('top-status-text');
  const toastHub = document.getElementById('toast-hub');

  // --- DOM Elements: Pairing Page ---
  const hostIpVal = document.getElementById('host-ip-val');
  const pairingTokenVal = document.getElementById('pairing-token-val');
  const connectedCountVal = document.getElementById('connected-count-val');
  const qrImage = document.getElementById('qr-image');
  const qrSpinner = document.getElementById('qr-spinner');
  const qrFallback = document.getElementById('qr-fallback');
  const copyIpBtn = document.getElementById('copy-ip-btn');
  const copyTokenBtn = document.getElementById('copy-token-btn');
  const toggleTokenBtn = document.getElementById('toggle-token-btn');
  const tokenEyeIcon = document.getElementById('token-eye-icon');
  const hostIpSelect = document.getElementById('host-ip-select');
  const ipCountBadge = document.getElementById('ip-count-badge');
  const terminalScreenCompact = document.getElementById('terminal-screen-compact');

  // --- DOM Elements: Deck Apps Page ---
  const dropTargetZone = document.getElementById('drop-target-zone');
  const filePickerInput = document.getElementById('file-picker-input');
  const categoryChips = document.querySelectorAll('.category-chip');
  const countDev = document.getElementById('count-dev');
  const countUtil = document.getElementById('count-util');
  const countMedia = document.getElementById('count-media');
  const appSearchInput = document.getElementById('app-search-input');
  const scanAppsBtn = document.getElementById('scan-apps-btn');
  const appsFullGrid = document.getElementById('apps-full-grid');
  const appsEmptyState = document.getElementById('apps-empty-state');

  // --- DOM Elements: Deck Builder Studio (PhoneDeck-style) ---
  const pdPagesList = document.getElementById('pd-pages-list');
  const pdDeviceName = document.getElementById('pd-device-name');
  const pdDeviceSub = document.getElementById('pd-device-sub');
  const pdStatusDot = document.getElementById('pd-status-dot');
  const pdStatusText = document.getElementById('pd-status-text');
  const pdMirrorDot = document.getElementById('pd-mirror-dot');
  const pdMirrorText = document.getElementById('pd-mirror-text');
  const pdPhoneDots = document.getElementById('pd-phone-dots');
  const pdPaletteSearch = document.getElementById('pd-palette-search');
  const pdPaletteCount = document.getElementById('pd-palette-count');
  const pdAddExeBtn = document.getElementById('pd-add-exe-btn');
  const pdFilePicker = document.getElementById('pd-file-picker');
  const pdScanAppsBtn = document.getElementById('pd-scan-apps-btn');
  const pdAppsModalBackdrop = document.getElementById('pd-apps-modal-backdrop');
  const pdAppsModalClose = document.getElementById('pd-apps-modal-close');
  const pdAppsModalSearch = document.getElementById('pd-apps-modal-search');
  const pdAppsModalList = document.getElementById('pd-apps-modal-list');
  let discoveredRunningApps = [];
  let discoveredInstalledApps = [];
  let hasScannedSystemApps = false;
  let isScanningSystemApps = false;
  const deckActiveName = document.getElementById('deck-active-name');
  const deckAddScreenBtn = document.getElementById('deck-add-screen-btn');
  const deckRenameScreenBtn = document.getElementById('deck-rename-screen-btn');
  const deckDeleteScreenBtn = document.getElementById('deck-delete-screen-btn');
  const deckGrid4x2 = document.getElementById('deck-grid-4x2');
  const deckPaletteTabs = document.querySelectorAll('#deck-palette-tabs .pd-dock-tab');
  const deckPaletteGrid = document.getElementById('deck-palette-grid');

  // --- DOM Elements: Terminal Page ---
  const terminalScreenFull = document.getElementById('terminal-screen-full');
  const terminalFilterFull = document.getElementById('terminal-filter-full');
  const terminalAutoscrollFull = document.getElementById('terminal-autoscroll-full');
  const terminalClearFullBtn = document.getElementById('terminal-clear-full-btn');
  const terminalCopyFullBtn = document.getElementById('terminal-copy-full-btn');

  // --- DOM Elements: Settings Page ---
  const regenerateTokenBtn = document.getElementById('regenerate-token-btn');
  const revokeDevicesBtn = document.getElementById('revoke-devices-btn');
  const settingsDevicesSummary = document.getElementById('settings-devices-summary');
  const settingsUpdateStatus = document.getElementById('settings-update-status');
  const checkUpdatesBtn = document.getElementById('check-updates-btn');
  const restartUpdateBtn = document.getElementById('restart-update-btn');
  const versionLabel = document.querySelector('.version-label');

  // --- DOM Elements: Clipboard Hub & Transceiver ---
  const pairingViewClipboardBtn = document.getElementById('pairing-view-clipboard-btn');
  const quickPhoneClipContent = document.getElementById('quick-phone-clip-content');
  const quickPhoneClipTime = document.getElementById('quick-phone-clip-time');
  const quickPhoneClipLength = document.getElementById('quick-phone-clip-length');
  const quickCopyPhoneBtn = document.getElementById('quick-copy-phone-btn');

  const fullPhoneClipContent = document.getElementById('full-phone-clip-content');
  const fullPhoneClipTime = document.getElementById('full-phone-clip-time');
  const fullPhoneClipLength = document.getElementById('full-phone-clip-length');
  const fullCopyPhoneBtn = document.getElementById('full-copy-phone-btn');
  const clipboardHistoryContainer = document.getElementById('clipboard-history-container');
  const clearClipboardHistoryBtn = document.getElementById('clear-clipboard-history-btn');

  // ========================================================================
  // 1. Tab Page Switching
  // ========================================================================
  function switchPage(pageId) {
    navItems.forEach((btn) => {
      if (btn.getAttribute('data-page') === pageId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    pageViews.forEach((view) => {
      if (view.id === pageId) {
        view.classList.add('active');
      } else {
        view.classList.remove('active');
      }
    });

    if (pageId === 'page-apps') {
      renderAppsGrid();
    } else if (pageId === 'page-deck') {
      fetchDeckState();
    } else if (pageId === 'page-clipboard') {
      fetchClipboardState();
    }
  }

  navItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      const pageId = btn.getAttribute('data-page');
      if (pageId) switchPage(pageId);
    });
  });

  if (pairingViewAllLogsBtn) {
    pairingViewAllLogsBtn.addEventListener('click', () => {
      switchPage('page-terminal');
    });
  }

  if (pairingViewClipboardBtn) {
    pairingViewClipboardBtn.addEventListener('click', () => {
      switchPage('page-clipboard');
    });
  }

  // ========================================================================
  // 2. Window Controls
  // ========================================================================
  if (winMinBtn) {
    winMinBtn.addEventListener('click', () => {
      if (ipcRenderer) ipcRenderer.send('window:minimize');
    });
  }
  if (winMaxBtn) {
    winMaxBtn.addEventListener('click', () => {
      if (ipcRenderer) ipcRenderer.send('window:maximize');
    });
  }
  if (winCloseBtn) {
    winCloseBtn.addEventListener('click', () => {
      if (ipcRenderer) ipcRenderer.send('window:close');
      else showToast('Close to tray is enabled in desktop app', 'info');
    });
  }

  // ========================================================================
  // 2.5 Software Updates (Electron Auto-Updater)
  // ========================================================================
  if (ipcRenderer) {
    ipcRenderer.invoke('app:get-version').then((ver) => {
      if (ver) {
        if (versionLabel) versionLabel.textContent = `v${ver}`;
        if (settingsUpdateStatus) settingsUpdateStatus.textContent = `v${ver} — Up to date`;
      }
    }).catch(() => {});

    ipcRenderer.on('update:status', (event, data) => {
      if (!settingsUpdateStatus) return;
      if (data.status === 'checking') {
        settingsUpdateStatus.textContent = 'Checking GitHub Releases for updates...';
      } else if (data.status === 'available') {
        settingsUpdateStatus.textContent = `New update v${data.version} found! Downloading...`;
        showToast(`Update v${data.version} is downloading in background`, 'info');
      } else if (data.status === 'downloading') {
        settingsUpdateStatus.textContent = `Downloading update: ${data.percent}%`;
      } else if (data.status === 'downloaded') {
        settingsUpdateStatus.textContent = `DevDeck v${data.version} is downloaded and ready!`;
        if (restartUpdateBtn) restartUpdateBtn.style.display = 'inline-flex';
        showToast(`DevDeck v${data.version} downloaded! Restart to apply.`, 'success');
      } else if (data.status === 'up-to-date') {
        settingsUpdateStatus.textContent = `v${data.version} — You are on the latest version`;
      } else if (data.status === 'error') {
        settingsUpdateStatus.textContent = `Update check: ${data.error || 'Check network'}`;
      }
    });

    if (checkUpdatesBtn) {
      checkUpdatesBtn.addEventListener('click', () => {
        if (settingsUpdateStatus) settingsUpdateStatus.textContent = 'Checking for updates...';
        ipcRenderer.invoke('app:check-for-updates').then((res) => {
          if (!res.success) {
            const errMsg = res.error || res.message || 'Failed to check for updates';
            if (settingsUpdateStatus) settingsUpdateStatus.textContent = errMsg;
            showToast(errMsg, 'info');
          }
        }).catch((err) => {
          if (settingsUpdateStatus) settingsUpdateStatus.textContent = err.message;
        });
      });
    }

    if (restartUpdateBtn) {
      restartUpdateBtn.addEventListener('click', () => {
        ipcRenderer.invoke('app:install-update');
      });
    }
  } else {
    // Non-Electron web browser fallback
    fetch('/api/status')
      .then((r) => r.json())
      .then((data) => {
        if (data && data.version) {
          if (versionLabel) versionLabel.textContent = `v${data.version}`;
          if (settingsUpdateStatus) settingsUpdateStatus.textContent = `v${data.version} (Web Dashboard)`;
        }
      })
      .catch(() => {});
  }

  // ========================================================================
  // 3. Toast Notifications
  // ========================================================================
  function showToast(message, type = 'success', action = null) {
    if (!toastHub) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    if (action && action.label && typeof action.onClick === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.className = 'toast-action-btn';
      actionBtn.textContent = action.label;
      actionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        try {
          action.onClick();
        } catch (err) {
          console.error('Toast action failed:', err);
        }
        toast.remove();
      });
      toast.appendChild(actionBtn);
    }

    toastHub.appendChild(toast);
    const duration = action ? 5500 : 2600;
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 200);
    }, duration);
  }

  // ========================================================================
  // 4. Copy Handlers
  // ========================================================================
  if (copyIpBtn) {
    copyIpBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(currentHostIp).then(() => {
        showToast(`Copied Host IP: ${currentHostIp}`);
      }).catch(() => {
        showToast('Failed to copy to clipboard', 'error');
      });
    });
  }

  if (copyTokenBtn) {
    copyTokenBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(currentPairingToken).then(() => {
        showToast('Pairing token copied to clipboard');
      }).catch(() => {
        showToast('Failed to copy to clipboard', 'error');
      });
    });
  }

  // ========================================================================
  // 5. QR Code Resolver (Reliable Base64 display & IP Selection)
  // ========================================================================
  function fetchQRCode(hostOverride) {
    if (qrSpinner) qrSpinner.style.display = 'block';
    if (qrFallback) qrFallback.style.display = 'none';

    const url = hostOverride ? `/api/qr-code?host=${encodeURIComponent(hostOverride)}` : '/api/qr-code';

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then((data) => {
        const qrSrc = data.dataUrl || data.qrCode;
        if (qrSrc && qrImage) {
          qrImage.src = qrSrc;
          qrImage.style.display = 'block';
          if (qrSpinner) qrSpinner.style.display = 'none';
        } else {
          throw new Error('Empty QR code response');
        }

        if (data.pairingToken) {
          currentPairingToken = data.pairingToken;
          updateTokenDisplay(currentPairingToken);
        }

        if (Array.isArray(data.ips) && data.ips.length > 0) {
          renderIpSelector(data.ips, data.host || hostOverride);
        }
      })
      .catch((err) => {
        console.warn('QR Code fetch error:', err);
        // Fallback retry via /api/pairing/qr
        fetch('/api/pairing/qr')
          .then((res) => res.json())
          .then((data) => {
            const qrSrc = data.dataUrl || data.qrCode;
            if (qrSrc && qrImage) {
              qrImage.src = qrSrc;
              qrImage.style.display = 'block';
              if (qrSpinner) qrSpinner.style.display = 'none';
            }
          })
          .catch(() => {
            if (qrSpinner) qrSpinner.style.display = 'none';
            if (qrFallback) qrFallback.style.display = 'block';
          });
      });
  }

  if (qrFallback) {
    qrFallback.addEventListener('click', () => {
      fetchQRCode();
    });
  }

  function renderIpSelector(ips, activeHost) {
    detectedIps = ips || [];
    if (!detectedIps.length) return;

    const port = currentHostIp.includes(':') ? currentHostIp.split(':')[1] : 8081;

    if (ipCountBadge) {
      if (detectedIps.length > 1) {
        ipCountBadge.textContent = `${detectedIps.length} Interfaces`;
        ipCountBadge.style.display = 'inline-block';
      } else {
        ipCountBadge.style.display = 'none';
      }
    }

    if (hostIpSelect) {
      if (detectedIps.length > 1) {
        hostIpSelect.innerHTML = '';
        detectedIps.forEach((ip) => {
          const opt = document.createElement('option');
          opt.value = ip;
          let label = ip;
          if (ip.startsWith('192.168.')) label += ' (Wi-Fi/LAN)';
          else if (ip.startsWith('10.')) label += ' (Private LAN)';
          else if (ip.startsWith('172.')) label += ' (Virtual/WSL)';
          opt.textContent = label;
          if (activeHost && (activeHost === ip || activeHost.startsWith(ip))) {
            opt.selected = true;
          }
          hostIpSelect.appendChild(opt);
        });
        hostIpSelect.style.display = 'inline-block';
        if (hostIpVal) hostIpVal.style.display = 'none';
      } else {
        hostIpSelect.style.display = 'none';
        if (hostIpVal) hostIpVal.style.display = 'inline-block';
      }
    }

    const currentIp = activeHost || detectedIps[0];
    currentHostIp = `${currentIp}:${port}`;
    if (hostIpVal) hostIpVal.textContent = currentHostIp;
  }

  if (hostIpSelect) {
    hostIpSelect.addEventListener('change', (e) => {
      const selectedIp = e.target.value;
      const port = currentHostIp.includes(':') ? currentHostIp.split(':')[1] : 8081;
      currentHostIp = `${selectedIp}:${port}`;
      if (hostIpVal) hostIpVal.textContent = currentHostIp;
      fetchQRCode(selectedIp);
      showToast(`Active Host IP switched to ${selectedIp}`, 'info');
    });
  }

  function updateTokenDisplay(token) {
    if (token) currentPairingToken = token;
    if (!pairingTokenVal) return;

    if (isTokenRevealed) {
      pairingTokenVal.textContent = currentPairingToken || 'None';
      pairingTokenVal.style.fontSize = '11px';
      pairingTokenVal.style.letterSpacing = '0.5px';
    } else {
      if (currentPairingToken && currentPairingToken.length > 10) {
        pairingTokenVal.textContent = `${currentPairingToken.substring(0, 4)}...${currentPairingToken.substring(currentPairingToken.length - 2)}`;
      } else {
        pairingTokenVal.textContent = currentPairingToken || 'a8f4...e9';
      }
      pairingTokenVal.style.fontSize = '13px';
      pairingTokenVal.style.letterSpacing = 'normal';
    }

    if (tokenEyeIcon) {
      if (isTokenRevealed) {
        // Lucide Eye-Off SVG
        tokenEyeIcon.innerHTML = `
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/>
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
          <line x1="2" y1="2" x2="22" y2="22"/>
        `;
      } else {
        // Lucide Eye SVG
        tokenEyeIcon.innerHTML = `
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
          <circle cx="12" cy="12" r="3"/>
        `;
      }
    }
  }

  if (toggleTokenBtn) {
    toggleTokenBtn.addEventListener('click', () => {
      isTokenRevealed = !isTokenRevealed;
      updateTokenDisplay();
      showToast(isTokenRevealed ? 'Pairing token revealed' : 'Pairing token hidden', 'info');
    });
  }

  if (pairingTokenVal) {
    pairingTokenVal.addEventListener('click', () => {
      isTokenRevealed = !isTokenRevealed;
      updateTokenDisplay();
    });
  }

  // ========================================================================
  // 6. Deck Apps & Drag & Drop Management
  // ========================================================================
  categoryChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      categoryChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeCategory = chip.getAttribute('data-category') || 'Developer';
      renderAppsGrid();
    });
  });

  if (appSearchInput) {
    appSearchInput.addEventListener('input', (e) => {
      appSearchQuery = (e.target.value || '').trim().toLowerCase();
      renderAppsGrid();
    });
  }

  // Drop target zone click -> triggers native file picker or prompt
  if (dropTargetZone) {
    dropTargetZone.addEventListener('click', () => {
      if (filePickerInput) {
        filePickerInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach((eventName) => {
      dropTargetZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropTargetZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach((eventName) => {
      dropTargetZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropTargetZone.classList.remove('drag-over');
      });
    });

    dropTargetZone.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;

      const file = files[0];
      const filePath = file.path; // Available in Electron / Desktop

      if (filePath) {
        registerFile(filePath);
      } else {
        // Fallback prompt for browser testing
        const pathInput = prompt(`Register "${file.name}" with full executable path:`, 'C:\\Windows\\System32\\' + file.name);
        if (pathInput) registerFile(pathInput.trim(), file.name);
      }
    });
  }

  if (filePickerInput) {
    filePickerInput.addEventListener('change', (e) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const file = files[0];
      const filePath = file.path;
      if (filePath) {
        registerFile(filePath);
      } else {
        const pathInput = prompt(`Register "${file.name}" with full executable path:`, 'C:\\');
        if (pathInput) registerFile(pathInput.trim(), file.name);
      }
      filePickerInput.value = '';
    });
  }

  function registerFile(filePath, customName = '') {
    if (!socket) {
      showToast('Socket not connected', 'error');
      return;
    }

    const friendlyCategory = activeCategory === 'ALL' ? 'Developer' : activeCategory;
    showToast(`Registering ${filePath.split('\\').pop() || filePath}...`, 'info');

    socket.emit('launcher:register-from-file', {
      filePath: filePath,
      category: friendlyCategory,
      customName: customName
    }, (res) => {
      if (res && res.success) {
        showToast(`Successfully registered ${res.app?.name || 'app'}!`, 'success');
        fetchApps();
      } else {
        showToast(res?.error || 'Registration failed', 'error');
      }
    });
  }

  function updateCategoryCounts() {
    let dev = 0, util = 0, media = 0;
    allApps.forEach((app) => {
      const cat = (app.category || '').toLowerCase();
      if (cat.includes('dev') || cat.includes('code') || cat.includes('ide') || cat.includes('cmd') || cat.includes('terminal')) {
        dev++;
      } else if (cat.includes('media') || cat.includes('audio') || cat.includes('video') || cat.includes('music')) {
        media++;
      } else {
        util++;
      }
    });

    if (countDev) countDev.textContent = `(${dev})`;
    if (countUtil) countUtil.textContent = `(${util})`;
    if (countMedia) countMedia.textContent = `(${media})`;
  }

  function renderAppsGrid() {
    if (!appsFullGrid) return;
    appsFullGrid.innerHTML = '';

    const filtered = allApps.filter((app) => {
      const name = (app.name || '').toLowerCase();
      const path = (app.executablePath || '').toLowerCase();
      const cat = (app.category || '').toLowerCase();

      // Search match
      if (appSearchQuery && !name.includes(appSearchQuery) && !path.includes(appSearchQuery)) {
        return false;
      }

      // Category match
      if (activeCategory === 'ALL') return true;
      if (activeCategory === 'Developer') {
        return cat.includes('dev') || cat.includes('code') || cat.includes('ide') || cat.includes('cmd') || cat.includes('terminal');
      }
      if (activeCategory === 'Media') {
        return cat.includes('media') || cat.includes('audio') || cat.includes('music') || cat.includes('video');
      }
      return (!cat.includes('dev') && !cat.includes('media')) || cat.includes('util');
    });

    if (filtered.length === 0) {
      if (appsEmptyState) appsEmptyState.style.display = 'block';
      return;
    }

    if (appsEmptyState) appsEmptyState.style.display = 'none';

    filtered.forEach((app) => {
      const card = document.createElement('div');
      card.className = 'app-card';

      const iconContent = app.icon && app.icon.startsWith('data:image/')
        ? `<img src="${app.icon}" alt="${app.name}" />`
        : `<span class="fallback-symbol">⚡</span>`;

      card.innerHTML = `
        <div class="app-card-left">
          <div class="app-card-icon">
            ${iconContent}
          </div>
          <div class="app-card-details">
            <div class="app-card-name-row">
              <span class="app-card-name" title="${escapeHtml(app.name)}">${escapeHtml(app.name)}</span>
              <span class="app-card-category-pill">${escapeHtml(app.category || 'App')}</span>
            </div>
            <span class="app-card-path" title="${escapeHtml(app.executablePath)}">${escapeHtml(app.executablePath)}</span>
          </div>
        </div>
        <div class="app-card-actions">
          <button class="app-launch-btn" data-id="${app.id}">▶ Launch</button>
          <button class="app-delete-btn" data-id="${app.id}" title="Remove Application">✕</button>
        </div>
      `;

      // Launch event
      const launchBtn = card.querySelector('.app-launch-btn');
      launchBtn.addEventListener('click', () => {
        if (!socket) return;
        showToast(`Launching ${app.name}...`, 'info');
        socket.emit('launcher:launch-app', { id: app.id }, (res) => {
          if (res && res.success) {
            showToast(`Launched ${app.name}!`, 'success');
          } else {
            showToast(res?.error || 'Launch failed', 'error');
          }
        });
      });

      // Delete event
      const delBtn = card.querySelector('.app-delete-btn');
      delBtn.addEventListener('click', () => {
        if (!socket) return;
        if (confirm(`Remove "${app.name}" from DevDeck?`)) {
          socket.emit('launcher:delete-app', { id: app.id }, (res) => {
            if (res && res.success) {
              showToast(`Removed ${app.name}`, 'info');
              fetchApps();
            }
          });
        }
      });

      appsFullGrid.appendChild(card);
    });
  }

  // Scan installed apps button
  if (scanAppsBtn) {
    scanAppsBtn.addEventListener('click', () => {
      if (!socket) return;
      showToast('Scanning PC for installed applications...', 'info');
      socket.emit('launcher:scan-system-apps', (res) => {
        if (res && res.success) {
          const count = (res.running?.length || 0) + (res.installed?.length || 0);
          showToast(`Found ${count} system programs! Registering top apps...`, 'success');
          // Automatically register first 3 discovered if not already registered
          const discovered = [...(res.running || []), ...(res.installed || [])];
          discovered.slice(0, 5).forEach((d) => {
            if (d.executablePath) {
              socket.emit('launcher:register-from-file', {
                filePath: d.executablePath,
                category: d.category || 'Utility'
              });
            }
          });
          setTimeout(fetchApps, 600);
        } else {
          showToast('Failed to scan PC programs', 'error');
        }
      });
    });
  }

  // ========================================================================
  // 7. Terminal Logs Stream (Compact & Full Synchronized)
  // ========================================================================
  function getLogLevelClass(level) {
    const l = (level || 'INFO').toUpperCase();
    if (l === 'ERROR') return 'error';
    if (l === 'WARN') return 'warn';
    return 'info';
  }

  function createLogElement(entry) {
    const row = document.createElement('div');
    row.className = 'log-entry';

    const timestamp = entry.timestamp
      ? entry.timestamp.split('T')[1]?.substring(0, 8) || entry.timestamp
      : new Date().toLocaleTimeString();
    const tagClass = getLogLevelClass(entry.level);
    
    let iconSvg = '';
    if (tagClass === 'error') {
      iconSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    } else if (tagClass === 'warn') {
      iconSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    } else {
      iconSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#55B9AA" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    }

    row.innerHTML = `
      <span class="log-ts">[${timestamp}]</span>
      <span class="log-tag ${tagClass}">${entry.level.toUpperCase()}</span>
      <span class="log-sep">:</span>
      <span class="log-ico">${iconSvg}</span>
      <span class="log-text">${escapeHtml(entry.message)}</span>
    `;
    return row;
  }

  function appendTerminalLog(entry) {
    if (activeLogLevel !== 'ALL' && entry.level.toUpperCase() !== activeLogLevel) return;

    if (terminalScreenCompact) {
      terminalScreenCompact.appendChild(createLogElement(entry));
      if (terminalScreenCompact.children.length > 50) {
        terminalScreenCompact.firstElementChild.remove();
      }
      terminalScreenCompact.scrollTop = terminalScreenCompact.scrollHeight;
    }

    if (terminalScreenFull) {
      terminalScreenFull.appendChild(createLogElement(entry));
      if (autoScroll) {
        terminalScreenFull.scrollTop = terminalScreenFull.scrollHeight;
      }
    }
  }

  function renderAllLogs() {
    if (terminalScreenFull) {
      terminalScreenFull.innerHTML = '';
      const filtered = activeLogLevel === 'ALL'
        ? logHistory
        : logHistory.filter((l) => (l.level || 'INFO').toUpperCase() === activeLogLevel);

      filtered.forEach((entry) => {
        terminalScreenFull.appendChild(createLogElement(entry));
      });

      if (autoScroll) {
        terminalScreenFull.scrollTop = terminalScreenFull.scrollHeight;
      }
    }
  }

  if (terminalFilterFull) {
    terminalFilterFull.addEventListener('change', (e) => {
      activeLogLevel = e.target.value;
      renderAllLogs();
    });
  }

  if (terminalAutoscrollFull) {
    terminalAutoscrollFull.addEventListener('change', (e) => {
      autoScroll = e.target.checked;
    });
  }

  if (terminalClearFullBtn) {
    terminalClearFullBtn.addEventListener('click', () => {
      if (terminalScreenFull) terminalScreenFull.innerHTML = '';
      if (terminalScreenCompact) terminalScreenCompact.innerHTML = '';
      logHistory = [];
      showToast('Logs cleared');
    });
  }

  if (terminalCopyFullBtn) {
    terminalCopyFullBtn.addEventListener('click', () => {
      if (!terminalScreenFull) return;
      const text = Array.from(terminalScreenFull.querySelectorAll('.log-entry'))
        .map((el) => el.innerText)
        .join('\n');
      navigator.clipboard.writeText(text).then(() => {
        showToast('All logs copied to clipboard');
      }).catch(() => {
        showToast('Failed to copy logs', 'error');
      });
    });
  }

  // ========================================================================
  // 8. Settings View Actions
  // ========================================================================
  if (regenerateTokenBtn) {
    regenerateTokenBtn.addEventListener('click', () => {
      if (confirm('Regenerate pairing token? Connected devices may need to re-pair.')) {
        fetch('/api/qr-code')
          .then((res) => res.json())
          .then((data) => {
            if (data.pairingToken) {
              currentPairingToken = data.pairingToken;
              updateTokenDisplay(currentPairingToken);
              fetchQRCode();
              showToast('Pairing token regenerated successfully!');
            }
          });
      }
    });
  }

  if (revokeDevicesBtn) {
    revokeDevicesBtn.addEventListener('click', () => {
      if (confirm('Revoke all paired mobile devices? They will need to scan QR again.')) {
        showToast('All mobile devices revoked', 'info');
        allDevices = [];
        renderConnectedDevices(0);
      }
    });
  }

  // ========================================================================
  // 8.5 Clipboard Hub & Transceiver Logic
  // ========================================================================

  /**
   * Copies text to the PC system clipboard (Electron native API or Web API fallback)
   */
  function copyToNativeClipboard(text, targetBtn, successLabel = 'Copied to PC!') {
    if (!text) {
      showToast('Clipboard content is empty', 'info');
      return;
    }

    let copyPromise = null;

    // Electron desktop native clipboard (instant, zero browser permissions required)
    if (window.require) {
      try {
        const { clipboard } = window.require('electron');
        if (clipboard && clipboard.writeText) {
          clipboard.writeText(text);
          copyPromise = Promise.resolve();
        }
      } catch (e) {
        // Fallback to browser API
      }
    }

    if (!copyPromise) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        copyPromise = navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          copyPromise = Promise.resolve();
        } catch (err) {
          copyPromise = Promise.reject(err);
        }
        document.body.removeChild(ta);
      }
    }

    copyPromise
      .then(() => {
        const len = text.length;
        showToast(`Copied to PC clipboard (${len} char${len === 1 ? '' : 's'})`, 'success');
        if (targetBtn) {
          const origHtml = targetBtn.innerHTML;
          targetBtn.classList.add('copied');
          targetBtn.innerHTML = `<span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -1px; margin-right: 4px;"><polyline points="20 6 9 17 4 12"/></svg>${successLabel}</span>`;
          setTimeout(() => {
            targetBtn.classList.remove('copied');
            targetBtn.innerHTML = origHtml;
          }, 1800);
        }
      })
      .catch((err) => {
        console.error('Clipboard copy error:', err);
        showToast('Failed to copy to clipboard', 'error');
      });
  }

  /**
   * Updates received phone clipboard UI on both dashboard and dedicated page
   */
  function updatePhoneClipUI(content, timestamp) {
    latestPhoneClipboard = content || '';
    const hasContent = Boolean(latestPhoneClipboard && latestPhoneClipboard.length > 0);
    const timeStr = timestamp
      ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : 'Just now';
    const lenStr = `${latestPhoneClipboard.length} char${latestPhoneClipboard.length === 1 ? '' : 's'}`;

    // Quick access card on pairing dashboard
    if (quickPhoneClipContent) {
      if (hasContent) {
        quickPhoneClipContent.textContent = latestPhoneClipboard;
      } else {
        quickPhoneClipContent.innerHTML = '<span class="empty-hint">No content received from phone yet. Copy text on your phone to see it here!</span>';
      }
    }
    if (quickPhoneClipTime) quickPhoneClipTime.textContent = hasContent ? timeStr : 'Waiting for copy...';
    if (quickPhoneClipLength) quickPhoneClipLength.textContent = lenStr;
    if (quickCopyPhoneBtn) quickCopyPhoneBtn.disabled = !hasContent;

    // Full hub page
    if (fullPhoneClipContent) {
      if (hasContent) {
        fullPhoneClipContent.textContent = latestPhoneClipboard;
      } else {
        fullPhoneClipContent.innerHTML = '<span class="empty-hint">No content received from phone yet. Copy text on your phone and it will appear here!</span>';
      }
    }
    if (fullPhoneClipTime) fullPhoneClipTime.textContent = hasContent ? timeStr : 'Waiting for copy...';
    if (fullPhoneClipLength) fullPhoneClipLength.textContent = lenStr;
    if (fullCopyPhoneBtn) fullCopyPhoneBtn.disabled = !hasContent;
  }

  /**
   * Renders rolling synchronized clipboard history
   */
  function renderClipboardHistory(items) {
    if (!clipboardHistoryContainer) return;
    if (!items || items.length === 0) {
      clipboardHistoryContainer.innerHTML = '<div class="clipboard-history-empty">No sync history yet. Items copied on either device will appear here.</div>';
      return;
    }

    clipboardHistoryContainer.innerHTML = '';
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'clipboard-history-item';

      const isPhone = item.source === 'mobile' || item.source === 'phone';
      const badgeClass = isPhone ? 'phone' : 'desktop';
      const badgeIcon = isPhone
        ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="3"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`
        : `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;
      const badgeLabel = `${badgeIcon} ${isPhone ? 'PHONE' : 'PC'}`;
      const timeStr = item.timestamp
        ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '';

      const contentSafe = escapeHtml(item.content || '');

      row.innerHTML = `
        <div class="clip-item-left">
          <span class="clip-item-badge ${badgeClass}">${badgeLabel}</span>
          <span class="clip-item-content" title="${contentSafe}">${contentSafe}</span>
        </div>
        <div class="clip-item-right">
          <span class="clip-item-time">${timeStr}</span>
          <button class="clip-item-copy-btn" title="Copy to PC">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
            <span>Copy</span>
          </button>
        </div>
      `;

      const copyBtn = row.querySelector('.clip-item-copy-btn');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          copyToNativeClipboard(item.content, copyBtn, 'Copied');
        });
      }

      clipboardHistoryContainer.appendChild(row);
    });
  }

  // --- Wire UI Events for Quick Access Card & Full Page ---
  if (quickCopyPhoneBtn) {
    quickCopyPhoneBtn.addEventListener('click', () => {
      copyToNativeClipboard(latestPhoneClipboard, quickCopyPhoneBtn, 'Copied to PC!');
    });
  }

  if (fullCopyPhoneBtn) {
    fullCopyPhoneBtn.addEventListener('click', () => {
      copyToNativeClipboard(latestPhoneClipboard, fullCopyPhoneBtn, 'Copied to PC!');
    });
  }

  // Clear History button
  if (clearClipboardHistoryBtn) {
    clearClipboardHistoryBtn.addEventListener('click', () => {
      if (confirm('Clear synchronized clipboard history?')) {
        if (socket) {
          socket.emit('clipboard:clear-history');
        }
      }
    });
  }

  // ========================================================================
  // 9. Socket.IO Connection & Backend Synchronization
  // ========================================================================
  function initSocket() {
    if (typeof io === 'undefined') {
      console.warn('Socket.IO library not loaded yet');
      return;
    }

    socket = io({
      auth: { clientType: 'desktop-gui' },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: Infinity,
    });

    socket.on('connect', () => {
      if (topStatusText) topStatusText.textContent = 'Server Running :8081';
      fetchSystemInfo();
      fetchQRCode();
      fetchApps();
      fetchDeckState();
      fetchDevices();
      fetchClipboardState();
    });

    socket.on('disconnect', () => {
      if (topStatusText) topStatusText.textContent = 'Server Reconnecting...';
      renderConnectedDevices(0);
    });

    socket.on('launcher:apps:updated', (data) => {
      if (data && data.apps) {
        allApps = data.apps;
        updateCategoryCounts();
        renderAppsGrid();
        renderDeckPalette();
      }
    });

    socket.on('launcher:websites:updated', (data) => {
      if (data && Array.isArray(data.websites)) {
        allWebsites = data.websites;
        renderDeckPalette();
      }
    });

    socket.on('workspace:list:updated', (data) => {
      if (data && Array.isArray(data.workspaces)) {
        allWorkspaces = data.workspaces;
        renderDeckPalette();
      }
    });

    socket.on('deck:screens:updated', (data) => {
      if (data && Array.isArray(data.screens)) {
        deckScreens = data.screens;
        if (Array.isArray(data.systemActions)) deckSystemActions = data.systemActions;
        if (Array.isArray(data.templates)) deckTemplates = data.templates;
        ensureActiveDeckScreen();
        renderDeckBuilder();
      }
    });

    socket.on('device:list:updated', (data) => {
      if (data && data.devices) {
        allDevices = data.devices;
        renderConnectedDevices(data.activeDeviceCount);
      }
    });

    socket.on('clipboard:sync', (data) => {
      if (!data || !data.content) return;

      const isPhone = data.source === 'mobile' || data.source === 'phone';

      if (isPhone) {
        // Only update "Received from Phone" UI if the content originated from mobile phone
        updatePhoneClipUI(data.content, data.timestamp);

        // Prepend to history if not duplicate of latest item
        if (!clipboardHistory.length || clipboardHistory[0].content !== data.content) {
          clipboardHistory.unshift({
            id: 'clip_' + Date.now(),
            content: data.content,
            source: 'phone',
            timestamp: data.timestamp || Date.now()
          });
          if (clipboardHistory.length > 25) clipboardHistory.pop();
          renderClipboardHistory(clipboardHistory);
        }

        // Actionable notification with 1-click Copy to PC
        const preview = data.content.length > 28 ? data.content.substring(0, 28) + '...' : data.content;
        showToast(`Phone clipboard: "${preview}"`, 'info', {
          label: 'Copy to PC',
          onClick: () => {
            copyToNativeClipboard(data.content, null, 'Copied');
          }
        });
      } else {
        // Originated from desktop (Windows Ctrl+C background sync)
        // Record in history log without overwriting Phone UI or firing phone toast
        if (!clipboardHistory.length || clipboardHistory[0].content !== data.content) {
          clipboardHistory.unshift({
            id: 'clip_' + Date.now(),
            content: data.content,
            source: 'desktop',
            timestamp: data.timestamp || Date.now()
          });
          if (clipboardHistory.length > 25) clipboardHistory.pop();
          renderClipboardHistory(clipboardHistory);
        }
      }
    });

    socket.on('clipboard:history-cleared', () => {
      clipboardHistory = [];
      renderClipboardHistory(clipboardHistory);
      showToast('Clipboard history cleared', 'info');
    });

    socket.on('logs:history', (data) => {
      if (data && Array.isArray(data.logs) && data.logs.length > 0) {
        logHistory = data.logs;
        renderAllLogs();
      }
    });

    socket.on('logs:stream', (entry) => {
      logHistory.push(entry);
      if (logHistory.length > 500) logHistory.shift();
      appendTerminalLog(entry);
    });
  }

  function fetchClipboardState() {
    if (!socket) return;
    socket.emit('clipboard:get-state', (res) => {
      if (res && res.success) {
        if (res.lastPhoneContent) {
          const lastPhoneItem = (res.history || []).find((h) => h.source === 'mobile' || h.source === 'phone');
          updatePhoneClipUI(res.lastPhoneContent, lastPhoneItem ? lastPhoneItem.timestamp : null);
        }
        if (Array.isArray(res.history)) {
          clipboardHistory = res.history.map((item) => ({
            ...item,
            source: (item.source === 'mobile' || item.source === 'phone') ? 'phone' : 'desktop'
          }));
          renderClipboardHistory(clipboardHistory);
        }
      }
    });
  }

  function fetchSystemInfo() {
    if (!socket) return;
    socket.emit('system:info', (res) => {
      if (res && res.success) {
        const port = res.port || 8081;
        const ips = res.ips || [];
        const host = res.host || (ips[0] || '192.168.1.105');
        currentHostIp = `${host}:${port}`;
        if (hostIpVal) hostIpVal.textContent = currentHostIp;

        if (Array.isArray(ips) && ips.length > 0) {
          renderIpSelector(ips, host);
        }

        const token = res.token || res.pairingToken;
        if (token) {
          currentPairingToken = token;
          updateTokenDisplay(currentPairingToken);
        }

        if (typeof res.activeDeviceCount === 'number') {
          renderConnectedDevices(res.activeDeviceCount);
        }
      }
    });
  }

  function fetchApps() {
    if (!socket) return;
    // Emit 'launcher:apps' to get all registered apps
    socket.emit('launcher:apps', (res) => {
      if (res && res.success && Array.isArray(res.apps)) {
        allApps = res.apps;
        updateCategoryCounts();
        renderAppsGrid();
      }
    });
  }

  function fetchDevices() {
    if (!socket) return;
    socket.emit('device:list', (res) => {
      if (res && res.success && Array.isArray(res.devices)) {
        allDevices = res.devices;
        renderConnectedDevices(res.activeDeviceCount);
      }
    });
  }

  function renderConnectedDevices(explicitActiveCount) {
    if (!connectedCountVal) return;

    let activeCount = 0;
    if (typeof explicitActiveCount === 'number') {
      activeCount = explicitActiveCount;
    } else if (Array.isArray(allDevices)) {
      activeCount = allDevices.filter((d) => d.isOnline === true || d.status === 'connected' || d.authenticated === true).length;
    }

    connectedCountVal.textContent = activeCount > 0 ? `${activeCount} Connected` : '0 Connected';

    const dot = document.querySelector('.connected-indicator .teal-dot');
    if (dot) {
      if (activeCount > 0) {
        dot.classList.remove('inactive');
      } else {
        dot.classList.add('inactive');
      }
    }

    if (settingsDevicesSummary) {
      const totalTrusted = allDevices.length;
      if (totalTrusted === 0) {
        settingsDevicesSummary.textContent = '0 Authorized Devices';
      } else {
        settingsDevicesSummary.textContent = `${totalTrusted} Authorized Device${totalTrusted === 1 ? '' : 's'}${activeCount > 0 ? ` (${activeCount} Online)` : ''}`;
      }
    }
    if (typeof updateDeckDeviceCard === 'function') {
      updateDeckDeviceCard();
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ========================================================================
  // Deck Builder (Multi-Screen Virtual Stream Deck)
  // ========================================================================
  function fetchDeckState() {
    if (!socket) return;
    socket.emit('deck:screens:get', (res) => {
      if (res && res.success && Array.isArray(res.screens)) {
        deckScreens = res.screens;
        if (Array.isArray(res.systemActions)) deckSystemActions = res.systemActions;
        if (Array.isArray(res.templates)) deckTemplates = res.templates;
        ensureActiveDeckScreen();
        renderDeckBuilder();
      }
    });
    socket.emit('launcher:websites', (res) => {
      if (res && res.success && Array.isArray(res.websites)) {
        allWebsites = res.websites;
        renderDeckPalette();
      }
    });
    socket.emit('workspace:list', (res) => {
      if (res && res.success && Array.isArray(res.workspaces)) {
        allWorkspaces = res.workspaces;
        renderDeckPalette();
      }
    });
    if (!hasScannedSystemApps && !isScanningSystemApps) {
      scanSystemAppsForDock(false);
    }
  }

  function scanSystemAppsForDock(showFeedback = false) {
    if (!socket || isScanningSystemApps) return;
    isScanningSystemApps = true;
    if (showFeedback) showToast('Scanning running & installed PC apps...', 'info');
    socket.emit('launcher:scan-system-apps', (res) => {
      isScanningSystemApps = false;
      hasScannedSystemApps = true;
      if (res && res.success) {
        discoveredRunningApps = Array.isArray(res.running) ? res.running : [];
        discoveredInstalledApps = Array.isArray(res.installed) ? res.installed : [];
        renderDeckPalette();
        if (pdAppsModalBackdrop && pdAppsModalBackdrop.style.display === 'flex') {
          renderDiscoveredAppsModal(pdAppsModalSearch ? pdAppsModalSearch.value : '');
        }
        if (showFeedback) {
          const total = discoveredRunningApps.length + discoveredInstalledApps.length;
          showToast(`Loaded ${total} PC apps`, 'success');
        }
      }
    });
  }

  function ensureActiveDeckScreen() {
    if (!deckScreens.length) {
      activeDeckScreenId = null;
      return;
    }
    if (!activeDeckScreenId || !deckScreens.some((s) => s.id === activeDeckScreenId)) {
      activeDeckScreenId = deckScreens[0].id;
      selectedSlotIndex = null;
    }
  }

  function getDeckGlyph(iconName, itemType) {
    const key = String(iconName || '').toLowerCase();
    if (key.includes('volume_up')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L7 9H4c-.55 0-1 .45-1 1zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 4.45v.2c0 .38.25.71.6.85C17.18 6.53 19 9.06 19 12s-1.82 5.47-4.4 6.5c-.36.14-.6.47-.6.85v.2c0 .63.63 1.07 1.21.85C18.6 19.11 21 15.84 21 12s-2.4-7.11-5.79-8.4c-.58-.23-1.21.22-1.21.85z"/></svg>';
    }
    if (key.includes('volume_down')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L9 9H6c-.55 0-1 .45-1 1zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>';
    }
    if (key.includes('volume_off') || key.includes('mute')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.63 3.63a.996.996 0 0 0 0 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34a.996.996 0 1 0 1.41-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0zM19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-3.83-2.4-7.11-5.78-8.4-.59-.23-1.22.23-1.22.86v.19c0 .38.25.71.61.85C17.18 6.54 19 9.06 19 12zm-8.71-6.29l-.17.17L12 7.76V6.41c0-.89-1.08-1.33-1.71-.7zM16.5 12c0-1.77-1.02-3.29-2.5-4.03v1.79l2.48 2.48c.01-.08.02-.16.02-.24z"/></svg>';
    }
    if (key.includes('brightness_high')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8.69V6c0-1.1-.9-2-2-2h-2.69l-1.9-1.9c-.78-.78-2.05-.78-2.83 0L8.69 4H6c-1.1 0-2 .9-2 2v2.69l-1.9 1.9c-.78.78-.78 2.05 0 2.83l1.9 1.9V18c0 1.1.9 2 2 2h2.69l1.9 1.9c.78.78 2.05.78 2.83 0l1.9-1.9H18c1.1 0 2-.9 2-2v-2.69l1.9-1.9c.78-.78.78-2.05 0-2.83L20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z"/></svg>';
    }
    if (key.includes('brightness_low')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8.69V6c0-1.1-.9-2-2-2h-2.69l-1.9-1.9c-.78-.78-2.05-.78-2.83 0L8.69 4H6c-1.1 0-2 .9-2 2v2.69l-1.9 1.9c-.78.78-.78 2.05 0 2.83l1.9 1.9V18c0 1.1.9 2 2 2h2.69l1.9 1.9c.78.78 2.05.78 2.83 0l1.9-1.9H18c1.1 0 2-.9 2-2v-2.69l1.9-1.9c.78-.78.78-2.05 0-2.83L20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z"/></svg>';
    }
    if (key.includes('play_pause')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5l9 7-9 7V5zm10 0h2.5v14H16V5z"/></svg>';
    }
    if (key.includes('skip_previous')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>';
    }
    if (key.includes('skip_next')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>';
    }
    if (key.includes('stop_media')) {
      return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>';
    }
    if (key === 'lock') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
    }
    if (key.includes('sleep')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
    }
    if (key.includes('display_off')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M3 3l18 18"/></svg>';
    }
    if (key.includes('restart')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>';
    }
    if (key.includes('power_off')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2v10"/><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/></svg>';
    }
    if (key.includes('screenshot')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3"/></svg>';
    }
    if (key.includes('full_capture')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3.2"/></svg>';
    }
    if (key.includes('screen_record')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/></svg>';
    }
    if (key.includes('task_manager')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 12 7 12 10 5 14 19 17 12 21 12"/></svg>';
    }
    if (key.includes('emoji')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>';
    }
    if (key.includes('clipboard_picker')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/></svg>';
    }
    if (key.includes('mic_off')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v5m6-2V5a3 3 0 0 0-3-3"/><path d="M19 10v2a7 7 0 0 1-11.5 5.4M5 10v2a7 7 0 0 0 7 7m0 0v3M3 3l18 18"/></svg>';
    }
    if (key.includes('dark_mode')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18V3z" fill="currentColor"/></svg>';
    }
    if (key.includes('delete_bin')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/></svg>';
    }
    if (key.includes('videocam') || key.includes('video_call') || key === 'zoom' || key === 'teams') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/></svg>';
    }
    if (key.includes('mic_on')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg>';
    }
    if (key.includes('hand')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10V6a2 2 0 0 0-4 0v8a6 6 0 0 0 12 0v-3"/></svg>';
    }
    if (key.includes('captions')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 13h4M13 13h4M7 16h6"/></svg>';
    }
    if (key.includes('chat') || key.includes('discord')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
    }
    if (key.includes('people')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 19a5 5 0 0 1 5-4"/></svg>';
    }
    if (key.includes('call_end')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 15c5-5 13-5 18 0l-2.5 3.5-3.5-2v-2.2a11 11 0 0 0-6 0v2.2l-3.5 2L3 15z"/></svg>';
    }
    if (key === 'call') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 3 5.18 2 2 0 0 1 5 3h3a2 2 0 0 1 2 1.72c.12.86.37 1.7.72 2.5a2 2 0 0 1-.45 2.11L9 10.6a16 16 0 0 0 4.4 4.4l1.27-1.27a2 2 0 0 1 2.11-.45c.8.35 1.64.6 2.5.72A2 2 0 0 1 22 16.92z"/></svg>';
    }
    if (key.includes('share_screen')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 13V8M9 10l3-3 3 3M8 21h8"/></svg>';
    }
    if (key.includes('headset_off')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 13.7-5.6M20 12v2a3 3 0 0 1-3 3M3 3l18 18"/></svg>';
    }
    if (key === 'search') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg>';
    }
    if (key.includes('inbox')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16v12l-3 4H7l-3-4V4z"/><path d="M4 13h5l2 2h2l2-2h5"/></svg>';
    }
    if (key.includes('check_all')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="2 12 7 17 16 7"/><polyline points="11 17 13 17 22 7"/></svg>';
    }
    if (key === 'pin') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 17v5M9 4h6l1 6 3 3H5l3-3 1-6z"/></svg>';
    }
    if (key.includes('broadcast') || key === 'obs') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9.5 9.5 0 0 0 0 13M18.5 5.5a9.5 9.5 0 0 1 0 13"/></svg>';
    }
    if (key.includes('layers')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>';
    }
    if (key === 'swap') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 10l-4 4 4 4M3 14h14M17 6l4 4-4 4M21 10H7"/></svg>';
    }
    if (key === 'save') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>';
    }
    if (key === 'wand') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 4l5 5L8 21l-5-5L15 4zM12 7l5 5"/></svg>';
    }
    if (key === 'heart') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
    }
    if (key === 'blur') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2.7l5.6 5.6a8 8 0 1 1-11.2 0L12 2.7z"/></svg>';
    }
    if (itemType === 'website' || key.includes('globe') || key.includes('chrome')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
    }
    if (itemType === 'workspace' || key.includes('flow')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    }
    if (key.includes('code') || key.includes('terminal')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>';
    }
    if (key.includes('music') || key.includes('spotify')) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12h6M12 9v6"/></svg>';
  }

  // Lightweight cached batched lazy icon extractor for discovered Windows apps
  const discoveredIconCache = new Map();
  const iconExtractQueue = [];
  const iconQueuedSet = new Set();
  let iconBatchInFlight = false;
  let iconBatchTimer = null;

  function scheduleIconBatch() {
    if (iconBatchInFlight || iconBatchTimer || iconExtractQueue.length === 0) return;
    iconBatchTimer = setTimeout(() => {
      iconBatchTimer = null;
      pumpIconQueue();
    }, 60);
  }

  function pumpIconQueue() {
    if (!socket || iconBatchInFlight || iconExtractQueue.length === 0) return;

    const batch = [];
    while (batch.length < 16 && iconExtractQueue.length > 0) {
      const exePath = iconExtractQueue.shift();
      if (!exePath || discoveredIconCache.has(exePath.toLowerCase())) continue;
      batch.push(exePath);
    }

    if (batch.length === 0) {
      scheduleIconBatch();
      return;
    }

    iconBatchInFlight = true;
    socket.emit('launcher:extract-discovered-icons', { paths: batch }, (res) => {
      iconBatchInFlight = false;
      const icons = (res && res.success && res.icons) ? res.icons : {};
      for (const exePath of batch) {
        const key = exePath.toLowerCase();
        const iconData = icons[key] || '';
        discoveredIconCache.set(key, iconData);
        if (iconData) {
          document.querySelectorAll(`.pd-dock-tile-box[data-exe-path="${CSS.escape(key)}"]`).forEach((box) => {
            box.innerHTML = `<img src="${iconData}" alt="" />`;
          });
        }
      }
      if (iconExtractQueue.length > 0) {
        pumpIconQueue();
      }
    });
  }

  function queueIconExtraction(exePath) {
    if (!exePath) return;
    const key = exePath.toLowerCase();
    if (discoveredIconCache.has(key) || iconQueuedSet.has(key)) return;
    iconQueuedSet.add(key);
    iconExtractQueue.push(exePath);
    scheduleIconBatch();
  }

  function updateDeckDeviceCard() {
    const onlineDevice = Array.isArray(allDevices)
      ? allDevices.find((d) => d.isOnline === true || d.status === 'connected' || d.authenticated === true)
      : null;

    if (onlineDevice) {
      if (pdDeviceName) pdDeviceName.textContent = onlineDevice.name || 'Mobile Device';
      if (pdStatusDot) pdStatusDot.classList.remove('off');
      if (pdStatusText) pdStatusText.textContent = 'Connected';
      if (pdDeviceSub) pdDeviceSub.textContent = 'DevDeck Mobile · LAN :8081';
      if (pdMirrorDot) pdMirrorDot.classList.remove('off');
      if (pdMirrorText) pdMirrorText.textContent = `Mirroring ${onlineDevice.name || 'Mobile Device'} · landscape`;
    } else {
      const firstPaired = Array.isArray(allDevices) && allDevices.length > 0 ? allDevices[0] : null;
      if (pdDeviceName) pdDeviceName.textContent = firstPaired ? firstPaired.name : 'No Device Paired';
      if (pdStatusDot) pdStatusDot.classList.add('off');
      if (pdStatusText) pdStatusText.textContent = 'Offline';
      if (pdDeviceSub) pdDeviceSub.textContent = firstPaired ? 'Waiting to reconnect...' : 'Scan QR in Pairing tab';
      if (pdMirrorDot) pdMirrorDot.classList.add('off');
      if (pdMirrorText) pdMirrorText.textContent = 'Waiting for mobile device · landscape';
    }
  }

  function renderSidebarScreens() {
    if (!pdPagesList) return;
    pdPagesList.innerHTML = '';

    deckScreens.forEach((sc, idx) => {
      const card = document.createElement('div');
      card.className = 'pd-page-card' + (sc.id === activeDeckScreenId ? ' active' : '');
      card.draggable = true;
      card.dataset.screenId = sc.id;
      const count = (sc.slots || []).filter(Boolean).length;

      let miniCellsHtml = '';
      for (let i = 0; i < 8; i++) {
        const slot = sc.slots ? sc.slots[i] : null;
        if (slot) {
          const inner = slot.icon && String(slot.icon).startsWith('data:image/')
            ? `<img src="${slot.icon}" alt="" />`
            : `<span>${getDeckGlyph(slot.icon, slot.itemType)}</span>`;
          miniCellsHtml += `<div class="pd-mini-cell filled">${inner}</div>`;
        } else {
          miniCellsHtml += `<div class="pd-mini-cell"></div>`;
        }
      }

      card.innerHTML = `
        <div class="pd-mini-grid">${miniCellsHtml}</div>
        <div class="pd-page-meta">
          <div class="pd-page-name" title="${escapeHtml(sc.name)}">${escapeHtml(sc.name)}</div>
          <div class="pd-page-submeta">Page ${idx + 1} · ${count}/8</div>
        </div>
        <div class="pd-page-reorder">
          <button class="pd-move-btn up" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="pd-move-btn down" title="Move down" ${idx === deckScreens.length - 1 ? 'disabled' : ''}>↓</button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.pd-move-btn')) return;
        activeDeckScreenId = sc.id;
        selectedSlotIndex = null;
        renderDeckBuilder();
      });

      card.querySelector('.pd-move-btn.up').addEventListener('click', (e) => {
        e.stopPropagation();
        if (!socket || idx <= 0) return;
        const nextScreens = deckScreens.slice();
        [nextScreens[idx - 1], nextScreens[idx]] = [nextScreens[idx], nextScreens[idx - 1]];
        deckScreens = nextScreens;
        renderDeckBuilder();
        socket.emit('deck:screen:reorder', { orderedIds: deckScreens.map((s) => s.id) });
      });

      card.querySelector('.pd-move-btn.down').addEventListener('click', (e) => {
        e.stopPropagation();
        if (!socket || idx >= deckScreens.length - 1) return;
        const nextScreens = deckScreens.slice();
        [nextScreens[idx + 1], nextScreens[idx]] = [nextScreens[idx], nextScreens[idx + 1]];
        deckScreens = nextScreens;
        renderDeckBuilder();
        socket.emit('deck:screen:reorder', { orderedIds: deckScreens.map((s) => s.id) });
      });

      card.addEventListener('dragstart', (e) => {
        draggedScreenId = sc.id;
        draggedSlot = null;
        draggedPaletteItem = null;
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `screen:${sc.id}`);
        }
      });

      card.addEventListener('dragend', () => {
        draggedScreenId = null;
        document.querySelectorAll('.drag-over-screen').forEach((el) => el.classList.remove('drag-over-screen'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        if ((draggedScreenId && draggedScreenId !== sc.id) || (draggedSlot && draggedSlot.screenId !== sc.id) || draggedPaletteItem) {
          card.classList.add('drag-over-screen');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over-screen');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over-screen');
        if (!socket) return;

        if (draggedScreenId && draggedScreenId !== sc.id) {
          const fromIdx = deckScreens.findIndex((s) => s.id === draggedScreenId);
          const toIdx = deckScreens.findIndex((s) => s.id === sc.id);
          if (fromIdx >= 0 && toIdx >= 0) {
            const nextScreens = deckScreens.slice();
            const [moved] = nextScreens.splice(fromIdx, 1);
            nextScreens.splice(toIdx, 0, moved);
            deckScreens = nextScreens;
            renderDeckBuilder();
            socket.emit('deck:screen:reorder', { orderedIds: deckScreens.map((s) => s.id) });
          }
          draggedScreenId = null;
          return;
        }

        if (draggedSlot && draggedSlot.screenId !== sc.id) {
          const targetIdx = (sc.slots || []).findIndex((s) => !s);
          if (targetIdx < 0) {
            showToast(`"${sc.name}" is full (8/8).`, 'info');
          } else {
            socket.emit('deck:slot:swap', {
              fromScreenId: draggedSlot.screenId,
              fromSlot: draggedSlot.slotIndex,
              toScreenId: sc.id,
              toSlot: targetIdx,
            }, (res) => {
              if (res && res.success) showToast(`Moved key to "${sc.name}"`, 'success');
            });
          }
          draggedSlot = null;
          return;
        }

        if (draggedPaletteItem) {
          const targetIdx = (sc.slots || []).findIndex((s) => !s);
          if (targetIdx < 0) {
            showToast(`"${sc.name}" is full (8/8).`, 'info');
          } else if (draggedPaletteItem.isDiscovered && draggedPaletteItem.executablePath) {
            socket.emit('launcher:register-from-file', {
              filePath: draggedPaletteItem.executablePath,
              category: draggedPaletteItem.category || 'Utility',
              targetScreenId: sc.id,
              targetSlotIndex: targetIdx,
            }, (res) => {
              if (res && res.success && res.app) {
                showToast(`Added ${res.app.name} to "${sc.name}"`, 'success');
                fetchApps();
              }
            });
          } else {
            socket.emit('deck:slot:assign', {
              screenId: sc.id,
              slotIndex: targetIdx,
              itemType: draggedPaletteItem.itemType,
              itemId: draggedPaletteItem.itemId,
            }, (res) => {
              if (res && res.success) showToast(`Added to "${sc.name}"`, 'success');
            });
          }
          draggedPaletteItem = null;
        }
      });

      pdPagesList.appendChild(card);
    });
  }

  function renderDeckBuilder() {
    updateDeckDeviceCard();
    renderSidebarScreens();
    if (!deckGrid4x2) return;

    const activeIdx = deckScreens.findIndex((s) => s.id === activeDeckScreenId);
    const activeScreen = activeIdx >= 0 ? deckScreens[activeIdx] : null;

    if (deckActiveName) deckActiveName.textContent = activeScreen ? activeScreen.name : 'No Page';
    if (deckDeleteScreenBtn) deckDeleteScreenBtn.disabled = deckScreens.length <= 1;
    if (deckRenameScreenBtn) deckRenameScreenBtn.disabled = !activeScreen;

    if (pdPhoneDots) {
      pdPhoneDots.innerHTML = '';
      deckScreens.forEach((sc, idx) => {
        const dot = document.createElement('span');
        dot.className = 'pd-phone-dot' + (idx === activeIdx ? ' active' : '');
        pdPhoneDots.appendChild(dot);
      });
    }

    deckGrid4x2.innerHTML = '';
    if (!activeScreen) {
      renderDeckPalette();
      return;
    }

    for (let i = 0; i < 8; i++) {
      const slotData = activeScreen.slots ? activeScreen.slots[i] : null;
      const slotEl = document.createElement('div');
      slotEl.className = 'pd-key' + (slotData ? ' filled' : '') + (selectedSlotIndex === i ? ' selected' : '');
      slotEl.dataset.slotIndex = String(i);
      if (slotData) slotEl.title = `${slotData.name} (${slotData.itemType === 'system_action' ? 'System' : slotData.itemType})`;

      if (slotData) {
        slotEl.draggable = true;
        const iconHtml = slotData.icon && String(slotData.icon).startsWith('data:image/')
          ? `<img class="pd-key-icon" src="${slotData.icon}" alt="${escapeHtml(slotData.name)}" />`
          : `<div class="pd-key-icon">${getDeckGlyph(slotData.icon, slotData.itemType)}</div>`;

        slotEl.innerHTML = `
          <button class="pd-key-clear" title="Remove from page">✕</button>
          ${iconHtml}
        `;

        slotEl.querySelector('.pd-key-clear').addEventListener('click', (e) => {
          e.stopPropagation();
          if (!socket) return;
          activeScreen.slots[i] = null;
          renderDeckBuilder();
          socket.emit('deck:slot:clear', { screenId: activeScreen.id, slotIndex: i });
        });

        slotEl.addEventListener('dragstart', (e) => {
          draggedSlot = { screenId: activeScreen.id, slotIndex: i };
          draggedPaletteItem = null;
          draggedScreenId = null;
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', `slot:${activeScreen.id}:${i}`);
          }
        });

        slotEl.addEventListener('dragend', () => {
          draggedSlot = null;
          document.querySelectorAll('.drag-over,.drag-over-screen').forEach((el) => el.classList.remove('drag-over', 'drag-over-screen'));
        });
      } else {
        slotEl.innerHTML = `<span class="pd-key-plus">+</span>`;
      }

      slotEl.addEventListener('click', () => {
        selectedSlotIndex = i;
        renderDeckBuilder();
      });

      slotEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        slotEl.classList.add('drag-over');
      });

      slotEl.addEventListener('dragleave', () => {
        slotEl.classList.remove('drag-over');
      });

      slotEl.addEventListener('drop', (e) => {
        e.preventDefault();
        slotEl.classList.remove('drag-over');
        if (!socket || !activeScreen) return;
        if (draggedSlot) {
          const fromScreen = deckScreens.find((s) => s.id === draggedSlot.screenId);
          if (fromScreen) {
            const tmp = fromScreen.slots[draggedSlot.slotIndex];
            fromScreen.slots[draggedSlot.slotIndex] = activeScreen.slots[i];
            activeScreen.slots[i] = tmp;
            renderDeckBuilder();
          }
          socket.emit('deck:slot:swap', {
            fromScreenId: draggedSlot.screenId,
            fromSlot: draggedSlot.slotIndex,
            toScreenId: activeScreen.id,
            toSlot: i,
          });
          draggedSlot = null;
        } else if (draggedPaletteItem) {
          const dropped = draggedPaletteItem;
          draggedPaletteItem = null;
          // Instant optimistic UI update on phone bezel
          activeScreen.slots[i] = {
            slotIndex: i,
            itemType: dropped.itemType,
            itemId: dropped.itemId || 'pending',
            name: dropped.name || 'App',
            icon: dropped.icon || null,
            payload: dropped.executablePath || '',
          };
          renderDeckBuilder();

          if (dropped.isDiscovered && dropped.executablePath) {
            const cachedIcon = discoveredIconCache.get(dropped.executablePath.toLowerCase()) || dropped.icon || null;
            socket.emit('launcher:register-from-file', {
              filePath: dropped.executablePath,
              category: dropped.category || 'Utility',
              icon: cachedIcon && cachedIcon.startsWith('data:image/') ? cachedIcon : null,
              targetScreenId: activeScreen.id,
              targetSlotIndex: i,
            }, (res) => {
              if (res && res.success && res.app) {
                showToast(`Added ${res.app.name} to Slot ${i + 1}`, 'success');
              }
            });
          } else {
            socket.emit('deck:slot:assign', {
              screenId: activeScreen.id,
              slotIndex: i,
              itemType: dropped.itemType,
              itemId: dropped.itemId,
            });
          }
        }
      });

      deckGrid4x2.appendChild(slotEl);
    }

    renderDeckPalette();
  }

  const DOCK_HIDDEN_APP_PATTERNS = [
    'applicationframehost',
    'textinputhost',
    'systemsettings',
    'shellexperiencehost',
    'startmenuexperiencehost',
    'searchhost',
    'searchapp',
    'runtimebroker',
    'lockapp',
    'svchost',
    'conhost',
    'sihost',
    'taskhostw',
    'dllhost',
    'dwm.exe',
    'nvidia overlay',
    'nvcontainer',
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
    'wabmig',
    'wab.exe',
    '\\windows\\system32\\',
    '\\windows\\syswow64\\',
    '\\windows\\systemapps\\',
  ];

  function isHiddenSystemApp(name, exePath) {
    const target = `${name || ''} ${exePath || ''}`.toLowerCase();
    return DOCK_HIDDEN_APP_PATTERNS.some((p) => target.includes(p));
  }

  function renderDeckPalette() {
    if (!deckPaletteGrid) return;
    deckPaletteGrid.innerHTML = '';

    let items = [];
    if (activePaletteType === 'app') {
      const seenKeys = new Set();
      const pushIfValid = (entry) => {
        if (isHiddenSystemApp(entry.name, entry.executablePath)) return;
        const nameKey = String(entry.name || '').trim().toLowerCase();
        const pathKey = String(entry.executablePath || '').trim().toLowerCase();
        if ((pathKey && seenKeys.has(pathKey)) || (nameKey && seenKeys.has(`n:${nameKey}`))) return;
        if (pathKey) seenKeys.add(pathKey);
        if (nameKey) seenKeys.add(`n:${nameKey}`);
        items.push(entry);
      };
      allApps.forEach((a) => {
        pushIfValid({ itemType: 'app', itemId: a.id, name: a.name, icon: a.icon, isDiscovered: false, executablePath: a.executablePath });
      });
      discoveredRunningApps.forEach((r) => {
        pushIfValid({ itemType: 'app', itemId: '', name: r.name, icon: r.icon, isDiscovered: true, isRunning: true, executablePath: r.executablePath, category: r.category || 'Utility' });
      });
      discoveredInstalledApps.forEach((d) => {
        pushIfValid({ itemType: 'app', itemId: '', name: d.name, icon: d.icon, isDiscovered: true, executablePath: d.executablePath, category: d.category || 'Utility' });
      });
    } else if (activePaletteType === 'website') {
      items = allWebsites.map((w) => ({ itemType: 'website', itemId: w.id, name: w.name, icon: w.icon }));
    } else if (activePaletteType === 'workspace') {
      items = allWorkspaces.map((ws) => ({ itemType: 'workspace', itemId: ws.id, name: ws.name, icon: ws.icon }));
    } else if (activePaletteType === 'system_action') {
      items = deckSystemActions.map((s) => ({ itemType: 'system_action', itemId: s.id, name: s.name, icon: s.icon }));
    }

    if (deckPaletteSearchQuery) {
      items = items.filter((it) => (it.name || '').toLowerCase().includes(deckPaletteSearchQuery));
    }
    if (pdPaletteCount) pdPaletteCount.textContent = String(items.length);

    if (items.length === 0) {
      deckPaletteGrid.innerHTML = `<div class="clipboard-history-empty" style="padding:12px;">No matching actions.</div>`;
      return;
    }

    items.forEach((item) => {
      const el = document.createElement('div');
      el.className = 'pd-dock-tile';
      el.draggable = true;
      el.title = `Click or drag "${item.name}" to a slot`;
      const pathKey = String(item.executablePath || '').toLowerCase();
      const cachedIcon = pathKey && discoveredIconCache.get(pathKey);
      const resolvedIcon = item.icon && String(item.icon).startsWith('data:image/')
        ? item.icon
        : (cachedIcon && cachedIcon.startsWith('data:image/') ? cachedIcon : null);

      const iconHtml = resolvedIcon
        ? `<img src="${resolvedIcon}" alt="${escapeHtml(item.name)}" />`
        : `<span class="pd-glyph">${getDeckGlyph(item.icon, item.itemType)}</span>`;

      el.innerHTML = `
        <div class="pd-dock-tile-box" ${pathKey ? `data-exe-path="${escapeHtml(pathKey)}"` : ''}>${iconHtml}</div>
        <div class="pd-dock-tile-name">${escapeHtml(item.name)}</div>
      `;

      if (item.itemType === 'app' && !resolvedIcon && item.executablePath) {
        queueIconExtraction(item.executablePath);
      }

      el.addEventListener('dragstart', (e) => {
        draggedPaletteItem = {
          itemType: item.itemType,
          itemId: item.itemId,
          name: item.name,
          icon: resolvedIcon || item.icon || null,
          isDiscovered: Boolean(item.isDiscovered),
          executablePath: item.executablePath || '',
          category: item.category || 'Utility',
        };
        draggedSlot = null;
        draggedScreenId = null;
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'copy';
          e.dataTransfer.setData('text/plain', `palette:${item.itemType}:${item.itemId || item.name}`);
        }
      });

      el.addEventListener('dragend', () => {
        draggedPaletteItem = null;
        document.querySelectorAll('.drag-over,.drag-over-screen').forEach((node) => node.classList.remove('drag-over', 'drag-over-screen'));
      });

      el.addEventListener('click', () => {
        const activeScreen = deckScreens.find((s) => s.id === activeDeckScreenId);
        if (!socket || !activeScreen) return;
        let targetSlot = selectedSlotIndex;
        if (targetSlot === null) {
          targetSlot = (activeScreen.slots || []).findIndex((s) => !s);
        }
        if (targetSlot < 0 || targetSlot > 7) {
          showToast('Page is full — click a slot to replace or add a new page.', 'info');
          return;
        }
        // Instant optimistic update on phone bezel
        activeScreen.slots[targetSlot] = {
          slotIndex: targetSlot,
          itemType: item.itemType,
          itemId: item.itemId || 'pending',
          name: item.name || 'App',
          icon: resolvedIcon || item.icon || null,
          payload: item.executablePath || '',
        };
        selectedSlotIndex = null;
        renderDeckBuilder();

        if (item.isDiscovered && item.executablePath) {
          socket.emit('launcher:register-from-file', {
            filePath: item.executablePath,
            category: item.category || 'Utility',
            icon: resolvedIcon && resolvedIcon.startsWith('data:image/') ? resolvedIcon : null,
            targetScreenId: activeScreen.id,
            targetSlotIndex: targetSlot,
          }, (res) => {
            if (res && res.success && res.app) {
              showToast(`Added ${res.app.name} to Slot ${targetSlot + 1}`, 'success');
            } else {
              showToast(res?.error || 'Failed to add app', 'error');
            }
          });
          return;
        }
        socket.emit('deck:slot:assign', {
          screenId: activeScreen.id,
          slotIndex: targetSlot,
          itemType: item.itemType,
          itemId: item.itemId,
        }, (res) => {
          if (res && res.success) {
            showToast(`Added ${item.name} to Slot ${targetSlot + 1}`, 'success');
          } else {
            showToast(res?.error || 'Failed to assign key', 'error');
          }
        });
      });

      if (item.itemType === 'app' && !item.isDiscovered && item.itemId) {
        el.addEventListener('dblclick', () => {
          if (!socket) return;
          socket.emit('launcher:launch-app', { id: item.itemId }, (res) => {
            if (res && res.success) showToast(`Launched ${item.name}`, 'success');
          });
        });
        el.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (!socket) return;
          openDeckModal({
            title: `Remove "${item.name}"?`,
            desc: 'Permanently remove this app from DevDeck and all screens.',
            confirmLabel: 'Remove App',
            showInput: false,
            onConfirm: () => {
              socket.emit('launcher:delete-app', { id: item.itemId }, (res) => {
                if (res && res.success) showToast(`Removed ${item.name}`, 'info');
              });
            },
          });
        });
      }

      deckPaletteGrid.appendChild(el);
    });
  }

  if (pdPaletteSearch) {
    pdPaletteSearch.addEventListener('input', (e) => {
      deckPaletteSearchQuery = String(e.target.value || '').trim().toLowerCase();
      renderDeckPalette();
    });
  }

  deckPaletteTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      deckPaletteTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activePaletteType = btn.getAttribute('data-palette') || 'app';
      renderDeckPalette();
    });
  });

  // Direct .exe / .lnk registration from Deck Builder
  if (pdAddExeBtn && pdFilePicker) {
    pdAddExeBtn.addEventListener('click', () => pdFilePicker.click());
    pdFilePicker.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || !file.path || !socket) return;
      const payload = { filePath: file.path, category: 'Developer' };
      if (activeDeckScreenId) payload.targetScreenId = activeDeckScreenId;
      if (selectedSlotIndex !== null) payload.targetSlotIndex = selectedSlotIndex;
      socket.emit('launcher:register-from-file', payload, (res) => {
        if (res && res.success && res.app) {
          showToast(`Added ${res.app.name}`, 'success');
          selectedSlotIndex = null;
          fetchApps();
        } else {
          showToast(res?.error || 'Failed to add app', 'error');
        }
      });
      pdFilePicker.value = '';
    });
  }

  // Drop native .exe / .lnk straight onto the phone bezel or dock
  const pdMainDropHost = document.getElementById('page-deck');
  if (pdMainDropHost) {
    pdMainDropHost.addEventListener('dragover', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
      }
    });
    pdMainDropHost.addEventListener('drop', (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
      e.preventDefault();
      if (!socket) return;
      const files = Array.from(e.dataTransfer.files);
      const slotNode = e.target.closest('.pd-key');
      const droppedSlotIdx = slotNode ? parseInt(slotNode.dataset.slotIndex, 10) : null;
      files.forEach((file) => {
        if (!file.path) return;
        const payload = { filePath: file.path, category: 'Developer' };
        if (activeDeckScreenId) payload.targetScreenId = activeDeckScreenId;
        if (files.length === 1 && Number.isInteger(droppedSlotIdx)) {
          payload.targetSlotIndex = droppedSlotIdx;
        }
        socket.emit('launcher:register-from-file', payload, (res) => {
          if (res && res.success && res.app) {
            showToast(`Added ${res.app.name}`, 'success');
            fetchApps();
          }
        });
      });
    });
  }

  // Running & Installed PC Apps Picker Modal
  function renderDiscoveredAppsModal(filterText = '') {
    if (!pdAppsModalList) return;
    const q = filterText.trim().toLowerCase();
    pdAppsModalList.innerHTML = '';

    const match = (app) => !q || (app.name || '').toLowerCase().includes(q) || (app.executablePath || '').toLowerCase().includes(q);
    const running = discoveredRunningApps.filter(match);
    const installed = discoveredInstalledApps.filter(match);

    const addGroup = (label, list, isRunning) => {
      if (list.length === 0) return;
      const hdr = document.createElement('div');
      hdr.className = 'pd-discovered-section';
      hdr.textContent = `${label} (${list.length})`;
      pdAppsModalList.appendChild(hdr);

      list.forEach((app) => {
        const row = document.createElement('div');
        row.className = 'pd-discovered-row';
        row.innerHTML = `
          <div class="pd-discovered-meta">
            <div class="pd-discovered-name">${escapeHtml(app.name || 'App')}${isRunning ? '<span class="pd-discovered-badge">RUNNING</span>' : ''}</div>
            <div class="pd-discovered-path" title="${escapeHtml(app.executablePath || '')}">${escapeHtml(app.executablePath || '')}</div>
          </div>
          <button class="pd-subtle-btn">+ Add</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          if (!socket || !app.executablePath) return;
          const payload = { filePath: app.executablePath, category: app.category || 'Utility' };
          if (activeDeckScreenId) payload.targetScreenId = activeDeckScreenId;
          if (selectedSlotIndex !== null) payload.targetSlotIndex = selectedSlotIndex;
          socket.emit('launcher:register-from-file', payload, (res) => {
            if (res && res.success && res.app) {
              showToast(`Added ${res.app.name}`, 'success');
              selectedSlotIndex = null;
              fetchApps();
            } else {
              showToast(res?.error || 'Failed to add app', 'error');
            }
          });
        });
        pdAppsModalList.appendChild(row);
      });
    };

    addGroup('Running Now', running, true);
    addGroup('Installed on PC', installed, false);

    if (running.length === 0 && installed.length === 0) {
      pdAppsModalList.innerHTML = `<div class="clipboard-history-empty">No matching PC apps found.</div>`;
    }
  }

  if (pdScanAppsBtn && pdAppsModalBackdrop) {
    pdScanAppsBtn.addEventListener('click', () => {
      if (!socket) return;
      pdAppsModalBackdrop.style.display = 'flex';
      if (pdAppsModalList) pdAppsModalList.innerHTML = `<div class="clipboard-history-empty">Scanning running and installed apps...</div>`;
      if (pdAppsModalSearch) pdAppsModalSearch.value = '';
      socket.emit('launcher:scan-system-apps', (res) => {
        if (res && res.success) {
          discoveredRunningApps = Array.isArray(res.running) ? res.running : [];
          discoveredInstalledApps = Array.isArray(res.installed) ? res.installed : [];
          renderDiscoveredAppsModal('');
        } else {
          if (pdAppsModalList) pdAppsModalList.innerHTML = `<div class="clipboard-history-empty">Failed to scan PC applications.</div>`;
        }
      });
    });
  }
  if (pdAppsModalClose && pdAppsModalBackdrop) {
    pdAppsModalClose.addEventListener('click', () => { pdAppsModalBackdrop.style.display = 'none'; });
  }
  if (pdAppsModalBackdrop) {
    pdAppsModalBackdrop.addEventListener('click', (e) => {
      if (e.target === pdAppsModalBackdrop) pdAppsModalBackdrop.style.display = 'none';
    });
  }
  if (pdAppsModalSearch) {
    pdAppsModalSearch.addEventListener('input', (e) => renderDiscoveredAppsModal(String(e.target.value || '')));
  }

  // Electron-safe custom modal (replaces window.prompt / window.confirm)
  const pdModalBackdrop = document.getElementById('pd-modal-backdrop');
  const pdModalTitle = document.getElementById('pd-modal-title');
  const pdModalDesc = document.getElementById('pd-modal-desc');
  const pdModalInput = document.getElementById('pd-modal-input');
  const pdModalCancel = document.getElementById('pd-modal-cancel');
  const pdModalConfirm = document.getElementById('pd-modal-confirm');
  let pdModalHandler = null;

  function closeDeckModal() {
    if (pdModalBackdrop) pdModalBackdrop.style.display = 'none';
    pdModalHandler = null;
  }

  function openDeckModal({ title, desc, defaultValue = '', confirmLabel = 'Save', showInput = true, onConfirm }) {
    if (!pdModalBackdrop) return;
    if (pdModalTitle) pdModalTitle.textContent = title;
    if (pdModalDesc) pdModalDesc.textContent = desc;
    if (pdModalConfirm) pdModalConfirm.textContent = confirmLabel;
    if (pdModalInput) {
      pdModalInput.style.display = showInput ? 'block' : 'none';
      pdModalInput.value = defaultValue;
    }
    pdModalHandler = onConfirm;
    pdModalBackdrop.style.display = 'flex';
    if (showInput && pdModalInput) {
      setTimeout(() => {
        pdModalInput.focus();
        pdModalInput.select();
      }, 20);
    }
  }

  if (pdModalCancel) pdModalCancel.addEventListener('click', closeDeckModal);
  if (pdModalBackdrop) {
    pdModalBackdrop.addEventListener('click', (e) => {
      if (e.target === pdModalBackdrop) closeDeckModal();
    });
  }
  if (pdModalConfirm) {
    pdModalConfirm.addEventListener('click', () => {
      const fn = pdModalHandler;
      const val = pdModalInput ? pdModalInput.value.trim() : '';
      closeDeckModal();
      if (fn) fn(val);
    });
  }
  if (pdModalInput) {
    pdModalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (pdModalConfirm) pdModalConfirm.click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeDeckModal();
      }
    });
  }

  const pdTemplateBackdrop = document.getElementById('pd-template-modal-backdrop');
  const pdTemplateClose = document.getElementById('pd-template-modal-close');
  const pdTemplateBlankInput = document.getElementById('pd-template-blank-input');
  const pdTemplateBlankBtn = document.getElementById('pd-template-blank-btn');
  const pdTemplateGrid = document.getElementById('pd-template-grid');

  function closeTemplateModal() {
    if (pdTemplateBackdrop) pdTemplateBackdrop.style.display = 'none';
  }

  function renderTemplateGrid() {
    if (!pdTemplateGrid) return;
    pdTemplateGrid.innerHTML = '';
    if (!deckTemplates || deckTemplates.length === 0) {
      pdTemplateGrid.innerHTML = '<p class="pd-modal-desc" style="grid-column: 1 / -1;">Templates loading…</p>';
      return;
    }
    deckTemplates.forEach((tpl) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pd-template-card';
      card.innerHTML = `
        <span class="pd-template-icon" style="color: ${tpl.accent || '#f3f4f6'}; background: ${tpl.accent ? tpl.accent + '1f' : 'rgba(255,255,255,0.07)'};">${getDeckGlyph(tpl.icon, 'system_action')}</span>
        <span class="pd-template-meta">
          <span class="pd-template-name">${escapeHtml(tpl.name)}</span>
          <span class="pd-template-desc">${escapeHtml(tpl.description || `${tpl.count || 8} controls`)}</span>
        </span>
      `;
      card.addEventListener('click', () => {
        if (!socket) return;
        socket.emit('deck:screen:create-from-template', { templateId: tpl.id }, (res) => {
          if (res && res.success && res.screen) {
            activeDeckScreenId = res.screen.id;
            if (Array.isArray(res.screens)) deckScreens = res.screens;
            selectedSlotIndex = 0;
            renderDeckBuilder();
            closeTemplateModal();
            showToast(`Added "${res.screen.name}" page`, 'success');
          } else {
            showToast(res?.error || 'Failed to add template', 'error');
          }
        });
      });
      pdTemplateGrid.appendChild(card);
    });
  }

  if (pdTemplateClose) pdTemplateClose.addEventListener('click', closeTemplateModal);
  if (pdTemplateBackdrop) {
    pdTemplateBackdrop.addEventListener('click', (e) => {
      if (e.target === pdTemplateBackdrop) closeTemplateModal();
    });
  }
  if (pdTemplateBlankBtn) {
    pdTemplateBlankBtn.addEventListener('click', () => {
      if (!socket) return;
      const name = (pdTemplateBlankInput?.value || '').trim() || `Page ${deckScreens.length + 1}`;
      socket.emit('deck:screen:create', { name, type: 'custom' }, (res) => {
        if (res && res.success && res.screen) {
          activeDeckScreenId = res.screen.id;
          if (Array.isArray(res.screens)) deckScreens = res.screens;
          selectedSlotIndex = 0;
          renderDeckBuilder();
          closeTemplateModal();
          showToast(`Created "${res.screen.name}"`, 'success');
        } else {
          showToast(res?.error || 'Failed to create page', 'error');
        }
      });
    });
  }
  if (pdTemplateBlankInput) {
    pdTemplateBlankInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (pdTemplateBlankBtn) pdTemplateBlankBtn.click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeTemplateModal();
      }
    });
  }

  function triggerAddDeckScreen() {
    if (!socket) return;
    if (pdTemplateBackdrop) {
      if (pdTemplateBlankInput) pdTemplateBlankInput.value = `Page ${deckScreens.length + 1}`;
      renderTemplateGrid();
      pdTemplateBackdrop.style.display = 'flex';
      if (pdTemplateBlankInput) {
        pdTemplateBlankInput.focus();
        pdTemplateBlankInput.select();
      }
      return;
    }
    const defaultName = `Page ${deckScreens.length + 1}`;
    openDeckModal({
      title: 'New Stream Deck Page',
      desc: 'Enter a name for the new page. It will appear immediately on mobile.',
      defaultValue: defaultName,
      confirmLabel: 'Create Page',
      showInput: true,
      onConfirm: (name) => {
        if (!name) return;
        socket.emit('deck:screen:create', { name, type: 'custom' }, (res) => {
          if (res && res.success && res.screen) {
            activeDeckScreenId = res.screen.id;
            if (Array.isArray(res.screens)) deckScreens = res.screens;
            selectedSlotIndex = 0;
            renderDeckBuilder();
            showToast(`Created "${res.screen.name}"`, 'success');
          } else {
            showToast(res?.error || 'Failed to create page', 'error');
          }
        });
      },
    });
  }

  if (deckAddScreenBtn) {
    deckAddScreenBtn.addEventListener('click', triggerAddDeckScreen);
  }

  if (deckRenameScreenBtn) {
    deckRenameScreenBtn.addEventListener('click', () => {
      const activeScreen = deckScreens.find((s) => s.id === activeDeckScreenId);
      if (!socket || !activeScreen) return;
      openDeckModal({
        title: 'Rename Page',
        desc: 'Update the display name for this Stream Deck page.',
        defaultValue: activeScreen.name,
        confirmLabel: 'Rename',
        showInput: true,
        onConfirm: (name) => {
          if (!name || name === activeScreen.name) return;
          activeScreen.name = name;
          renderDeckBuilder();
          socket.emit('deck:screen:rename', { id: activeScreen.id, name }, (res) => {
            if (res && res.success) {
              showToast(`Renamed to "${name}"`, 'success');
            } else {
              showToast(res?.error || 'Failed to rename page', 'error');
            }
          });
        },
      });
    });
  }

  if (deckDeleteScreenBtn) {
    deckDeleteScreenBtn.addEventListener('click', () => {
      const activeScreen = deckScreens.find((s) => s.id === activeDeckScreenId);
      if (!socket || !activeScreen || deckScreens.length <= 1) return;
      openDeckModal({
        title: `Delete "${activeScreen.name}"?`,
        desc: 'This removes the page from your deck. Your registered apps stay safe.',
        confirmLabel: 'Delete Page',
        showInput: false,
        onConfirm: () => {
          socket.emit('deck:screen:delete', { id: activeScreen.id }, (res) => {
            if (res && res.success) {
              if (Array.isArray(res.screens)) deckScreens = res.screens;
              ensureActiveDeckScreen();
              renderDeckBuilder();
              showToast(`Deleted "${activeScreen.name}"`, 'info');
            } else {
              showToast(res?.error || 'Failed to delete page', 'error');
            }
          });
        },
      });
    });
  }

  // --- Initial Bootstrap ---
  initSocket();
  fetchQRCode();
});
