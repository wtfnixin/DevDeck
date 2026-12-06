import 'package:devdeck/core/services/keycap_sound_service.dart';
import 'package:devdeck/core/storage/secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';

class _FakeBox implements Box {
  final Map<dynamic, dynamic> _data = {};

  @override
  dynamic get(key, {defaultValue}) =>
      _data.containsKey(key) ? _data[key] : defaultValue;

  @override
  Future<void> put(key, value) async => _data[key] = value;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('Keycap sound preferences', () {
    test('default to disabled with the mechanical soundpack', () {
      final storage = SecureStorage(_FakeBox());

      expect(storage.getKeycapSoundEnabled(), isFalse);
      expect(storage.getKeycapSoundPack(), 'mechanical');
      expect(KeycapSoundPack.fromId(storage.getKeycapSoundPack()),
          KeycapSoundPack.mechanical);
    });

    test('persist the toggle and selected pack', () async {
      final storage = SecureStorage(_FakeBox());

      await storage.setKeycapSoundEnabled(true);
      await storage.setKeycapSoundPack('typewriter');

      expect(storage.getKeycapSoundEnabled(), isTrue);
      expect(storage.getKeycapSoundPack(), 'typewriter');
      expect(KeycapSoundPack.fromId(storage.getKeycapSoundPack()),
          KeycapSoundPack.typewriter);
    });

    test('fall back to mechanical for an unknown pack', () {
      expect(KeycapSoundPack.fromId('missing'), KeycapSoundPack.mechanical);
      expect(KeycapSoundPack.fromId(null), KeycapSoundPack.mechanical);
    });
  });
}
