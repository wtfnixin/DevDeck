import 'dart:async';

import 'package:audioplayers/audioplayers.dart';

import '../storage/secure_storage.dart';
import '../utils/logger.dart';

enum KeycapSoundPack {
  mechanical('mechanical', 'Mechanical Click', 'sounds/mechanical.wav'),
  soft('soft', 'Soft Tactile Bump', 'sounds/soft.wav'),
  typewriter('typewriter', 'Typewriter', 'sounds/typewriter.wav'),
  pop('pop', 'Minimal Pop', 'sounds/pop.wav');

  const KeycapSoundPack(this.id, this.label, this.assetPath);

  final String id;
  final String label;
  final String assetPath;

  static KeycapSoundPack fromId(String? id) {
    for (final pack in values) {
      if (pack.id == id) return pack;
    }
    return mechanical;
  }
}

class KeycapSoundService {
  KeycapSoundService(this._storage);

  static const _playbackDuration = Duration(milliseconds: 80);

  final SecureStorage _storage;
  final Map<KeycapSoundPack, AudioPool> _pools = {};
  Future<void>? _loadFuture;

  Future<void> playKeycapPress() async {
    if (!_storage.getKeycapSoundEnabled()) return;
    await _play(KeycapSoundPack.fromId(_storage.getKeycapSoundPack()));
  }

  Future<void> preview(KeycapSoundPack pack) => _play(pack);

  Future<void> _play(KeycapSoundPack pack) async {
    try {
      await (_loadFuture ??= _loadSounds());
      final pool = _pools[pack];
      if (pool == null) return;
      final stop = await pool.start();
      Timer(_playbackDuration, () => unawaited(stop()));
    } catch (error) {
      _loadFuture = null;
      AppLogger.warning('Unable to play keycap sound', error);
    }
  }

  Future<void> _loadSounds() async {
    for (final pack in KeycapSoundPack.values) {
      _pools[pack] = await AudioPool.createFromAsset(
        path: pack.assetPath,
        minPlayers: 1,
        maxPlayers: 4,
        playerMode: PlayerMode.lowLatency,
      );
    }
  }

  Future<void> dispose() async {
    for (final pool in _pools.values) {
      await pool.dispose();
    }
    _pools.clear();
  }
}
