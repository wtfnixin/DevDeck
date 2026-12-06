import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/dependency_injection/injection_container.dart';
import '../../../../core/services/app_update_service.dart';
import '../../../../core/services/keycap_sound_service.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../authentication/presentation/bloc/auth_bloc.dart';
import '../../../authentication/presentation/bloc/auth_event.dart';
import '../../../clipboard/presentation/bloc/clipboard_bloc.dart';
import '../../../clipboard/presentation/bloc/clipboard_event.dart';
import '../../../updater/presentation/widgets/update_dialog.dart';

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  final _secureStorage = sl<SecureStorage>();
  final _updateService = sl<AppUpdateService>();
  late bool _clipboardEnabled;
  late int _desktopSwipeFingers;
  late bool _keycapSoundEnabled;
  late KeycapSoundPack _keycapSoundPack;
  String _currentAppVersion = 'Loading...';
  bool _isCheckingUpdate = false;

  @override
  void initState() {
    super.initState();
    _clipboardEnabled = _secureStorage.getClipboardSyncEnabled();
    _desktopSwipeFingers = _secureStorage.getDesktopSwipeFingers();
    _keycapSoundEnabled = _secureStorage.getKeycapSoundEnabled();
    _keycapSoundPack = KeycapSoundPack.fromId(_secureStorage.getKeycapSoundPack());
    _updateService.getCurrentVersion().then((ver) {
      if (mounted) setState(() => _currentAppVersion = 'v$ver');
    });
  }

  @override
  Widget build(BuildContext context) {
    final host = _secureStorage.getHost() ?? 'Not Connected';
    final port = _secureStorage.getPort()?.toString() ?? 'N/A';
    final deviceId = _secureStorage.getDeviceId() ?? 'Unknown';
    final deviceName = _secureStorage.getDeviceName() ?? 'Flutter Client';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Settings'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.go('/dashboard'),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 1. Connection Section
            _buildSectionHeader('Connection Info', Icons.dns_rounded),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.surfaceColor,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
              ),
              child: Column(
                children: [
                  _buildInfoRow('Host IP / PC IP', host),
                  const Divider(color: Colors.white12, height: 24),
                  _buildInfoRow('Port Number', port),
                  const Divider(color: Colors.white12, height: 24),
                  _buildInfoRow('Client Device Name', deviceName),
                  const Divider(color: Colors.white12, height: 24),
                  _buildInfoRow('Unique Device ID', deviceId, isValueCompact: true),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // 2. Preferences Section
            _buildSectionHeader('Preferences', Icons.tune_rounded),
            const SizedBox(height: 12),
            Container(
              decoration: BoxDecoration(
                color: AppTheme.surfaceColor,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
              ),
              child: Column(
                children: [
                  SwitchListTile(
                    value: _clipboardEnabled,
                    title: const Text('Clipboard Synchronization', style: TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: const Text('Share clipboard text automatically with your desktop', style: TextStyle(fontSize: 12)),
                    activeColor: AppTheme.primaryColor,
                    onChanged: (val) {
                      setState(() {
                        _clipboardEnabled = val;
                      });
                      context.read<ClipboardBloc>().add(ClipboardToggleSync(val));
                    },
                  ),
                  const Divider(color: Colors.white12, height: 1),
                  SwitchListTile(
                    value: _keycapSoundEnabled,
                    title: const Text('Keycap Sound Feedback', style: TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: const Text('Play a sound when a macro key is pressed', style: TextStyle(fontSize: 12)),
                    activeColor: AppTheme.primaryColor,
                    onChanged: (val) {
                      setState(() => _keycapSoundEnabled = val);
                      unawaited(_secureStorage.setKeycapSoundEnabled(val));
                      if (val) {
                        unawaited(sl<KeycapSoundService>().preview(_keycapSoundPack));
                      }
                    },
                  ),
                  const Divider(color: Colors.white12, height: 1),
                  ListTile(
                    title: const Text(
                      'Soundpack',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      _keycapSoundPack.label,
                      style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded, color: AppTheme.textSecondary),
                    onTap: () => _showSoundpackDialog(context),
                  ),
                  const Divider(color: Colors.white12, height: 1),
                  ListTile(
                    title: const Text(
                      'Desktop Switch Gesture',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      _getSwipeGestureSubtitle(_desktopSwipeFingers),
                      style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded, color: AppTheme.textSecondary),
                    onTap: () => _showSwipeGestureDialog(context),
                  ),
                  const Divider(color: Colors.white12, height: 1),
                  ListTile(
                    title: const Text(
                      'Check for Updates',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      'Installed Version: $_currentAppVersion',
                      style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                    ),
                    trailing: _isCheckingUpdate
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(AppTheme.primaryColor),
                            ),
                          )
                        : const Icon(Icons.refresh_rounded, color: AppTheme.textSecondary),
                    onTap: _isCheckingUpdate ? null : _handleManualUpdateCheck,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),

            // 3. Destructive Section
            _buildSectionHeader('Security Management', Icons.security_rounded),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () => _showUnpairDialog(context),
                icon: const Icon(Icons.link_off_rounded, color: Colors.white),
                label: const Text('Revoke Desktop Pairing', style: TextStyle(color: Colors.white)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.redAccent,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionHeader(String title, IconData icon) {
    return Row(
      children: [
        Icon(icon, size: 18, color: AppTheme.primaryColor),
        const SizedBox(width: 8),
        Text(
          title,
          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppTheme.textPrimary, letterSpacing: 0.5),
        ),
      ],
    );
  }

  Widget _buildInfoRow(String label, String value, {bool isValueCompact = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13)),
        const SizedBox(width: 16),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 13,
              color: AppTheme.textPrimary,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ),
      ],
    );
  }

  Future<void> _handleManualUpdateCheck() async {
    setState(() => _isCheckingUpdate = true);
    final update = await _updateService.checkForUpdate();
    if (!mounted) return;
    setState(() => _isCheckingUpdate = false);

    if (update != null) {
      UpdateDialog.show(context, releaseInfo: update, isManualCheck: true);
    } else {
      ScaffoldMessenger.of(context).clearSnackBars();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text("You are on the latest version ($_currentAppVersion)"),
          backgroundColor: AppTheme.surfaceColor,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  String _getSwipeGestureSubtitle(int fingers) {
    switch (fingers) {
      case 2:
        return '2-Finger Swipe (Recommended for Mobile)';
      case 3:
        return '3-Finger Swipe (Mac trackpad style)';
      default:
        return 'Disabled';
    }
  }

  void _showSoundpackDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Keycap Soundpack'),
        content: RadioGroup<KeycapSoundPack>(
          groupValue: _keycapSoundPack,
          onChanged: (selected) {
            if (selected == null) return;
            setState(() => _keycapSoundPack = selected);
            unawaited(_secureStorage.setKeycapSoundPack(selected.id));
            unawaited(sl<KeycapSoundService>().preview(selected));
            Navigator.pop(dialogContext);
          },
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: KeycapSoundPack.values.map((pack) {
              return RadioListTile<KeycapSoundPack>(
                value: pack,
                title: Text(pack.label),
                activeColor: AppTheme.primaryColor,
                contentPadding: EdgeInsets.zero,
              );
            }).toList(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _showSwipeGestureDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Desktop Switch Gesture'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Switch Windows Virtual Desktops by flicking horizontally across the middle of the screen.',
              style: TextStyle(fontSize: 13, color: AppTheme.textSecondary),
            ),
            const SizedBox(height: 12),
            RadioListTile<int>(
              value: 2,
              groupValue: _desktopSwipeFingers,
              title: const Text('2-Finger Swipe', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: const Text(
                'Recommended for Mobile. Bypasses OEM 3-finger screenshot and split-screen shortcuts.',
                style: TextStyle(fontSize: 11),
              ),
              activeColor: AppTheme.primaryColor,
              contentPadding: EdgeInsets.zero,
              onChanged: (val) {
                if (val != null) {
                  setState(() => _desktopSwipeFingers = val);
                  _secureStorage.setDesktopSwipeFingers(val);
                  Navigator.pop(dialogContext);
                }
              },
            ),
            RadioListTile<int>(
              value: 3,
              groupValue: _desktopSwipeFingers,
              title: const Text('3-Finger Swipe', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: const Text(
                'Mac trackpad style. Requires phone 3-finger screenshot to be disabled in phone settings.',
                style: TextStyle(fontSize: 11),
              ),
              activeColor: AppTheme.primaryColor,
              contentPadding: EdgeInsets.zero,
              onChanged: (val) {
                if (val != null) {
                  setState(() => _desktopSwipeFingers = val);
                  _secureStorage.setDesktopSwipeFingers(val);
                  Navigator.pop(dialogContext);
                }
              },
            ),
            RadioListTile<int>(
              value: 0,
              groupValue: _desktopSwipeFingers,
              title: const Text('Disabled', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: const Text(
                'Turn off multi-touch desktop switching.',
                style: TextStyle(fontSize: 11),
              ),
              activeColor: AppTheme.primaryColor,
              contentPadding: EdgeInsets.zero,
              onChanged: (val) {
                if (val != null) {
                  setState(() => _desktopSwipeFingers = val);
                  _secureStorage.setDesktopSwipeFingers(val);
                  Navigator.pop(dialogContext);
                }
              },
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  void _showUnpairDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Unpair Device?'),
        content: const Text(
          'This will revoke the connection credential token. You will need to scan the pairing QR code again to connect.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(dialogContext);
              context.read<AuthBloc>().add(AuthLogoutRequested());
              context.go('/pairing');
            },
            child: const Text('Unpair', style: TextStyle(color: Colors.redAccent)),
          ),
        ],
      ),
    );
  }
}
