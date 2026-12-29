using System;
using System.Runtime.InteropServices;
using Microsoft.Win32;

class SystemControl
{
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    private const int HWND_BROADCAST = 0xFFFF;
    private const uint WM_SYSCOMMAND = 0x0112;
    private const int SC_MONITORPOWER = 0xF170;
    private const uint WM_SETTINGCHANGE = 0x001A;
    private const uint SMTO_ABORTIFHUNG = 0x0002;

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll")]
    private static extern bool LockWorkStation();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam,
        uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);

    [DllImport("powrprof.dll", SetLastError = true)]
    private static extern bool SetSuspendState(bool hibernate, bool forceCritical, bool disableWakeEvent);

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern int SHEmptyRecycleBin(IntPtr hwnd, string pszRootPath, uint dwFlags);

    // Core Audio COM interfaces for microphone mute toggle
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorComObject { }

    private enum EDataFlow { eRender = 0, eCapture = 1, eAll = 2 }
    private enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(EDataFlow dataFlow, int dwStateMask, out IntPtr ppDevices);
        [PreserveSig]
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppEndpoint);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        [PreserveSig]
        int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioEndpointVolume
    {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out uint pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        [PreserveSig]
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        [PreserveSig]
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    private static void SendMediaKey(byte vk)
    {
        keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY, UIntPtr.Zero);
        keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    private static bool IsExtendedKey(byte vk)
    {
        return vk == 0x5B || vk == 0x5C // Left/Right Win
            || (vk >= 0x21 && vk <= 0x2E); // PageUp/Down, End/Home, Arrows, Insert, Delete
    }

    private static void SendHotkey(byte[] vks)
    {
        for (int i = 0; i < vks.Length; i++)
        {
            uint flags = IsExtendedKey(vks[i]) ? KEYEVENTF_EXTENDEDKEY : 0;
            keybd_event(vks[i], 0, flags, UIntPtr.Zero);
        }
        System.Threading.Thread.Sleep(25);
        for (int i = vks.Length - 1; i >= 0; i--)
        {
            uint flags = (IsExtendedKey(vks[i]) ? KEYEVENTF_EXTENDEDKEY : 0) | KEYEVENTF_KEYUP;
            keybd_event(vks[i], 0, flags, UIntPtr.Zero);
        }
    }

    private static int ToggleMicMute()
    {
        IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
        IMMDevice device;
        int hr = enumerator.GetDefaultAudioEndpoint(EDataFlow.eCapture, ERole.eConsole, out device);
        if (hr != 0 || device == null) return 1;

        Guid iid = typeof(IAudioEndpointVolume).GUID;
        object volObj;
        hr = device.Activate(ref iid, 23, IntPtr.Zero, out volObj);
        if (hr != 0 || volObj == null) return 1;

        IAudioEndpointVolume vol = (IAudioEndpointVolume)volObj;
        bool muted;
        hr = vol.GetMute(out muted);
        if (hr != 0) return 1;

        Guid ctx = Guid.Empty;
        vol.SetMute(!muted, ref ctx);
        Console.WriteLine(!muted ? "muted" : "unmuted");
        return 0;
    }

    private static int ToggleDarkMode()
    {
        const string keyPath = @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(keyPath, true))
        {
            if (key == null) return 1;
            object currentVal = key.GetValue("AppsUseLightTheme");
            int current = currentVal is int ? (int)currentVal : 1;
            int next = current == 0 ? 1 : 0;
            key.SetValue("AppsUseLightTheme", next, RegistryValueKind.DWord);
            key.SetValue("SystemUsesLightTheme", next, RegistryValueKind.DWord);

            UIntPtr result;
            SendMessageTimeout(
                new IntPtr(HWND_BROADCAST),
                WM_SETTINGCHANGE,
                UIntPtr.Zero,
                "ImmersiveColorSet",
                SMTO_ABORTIFHUNG,
                1000,
                out result
            );
            Console.WriteLine(next == 0 ? "dark" : "light");
            return 0;
        }
    }

    private static int ExecuteCommand(string[] args, out string output)
    {
        output = "";
        if (args.Length == 0) return 1;
        string cmd = args[0].ToLowerInvariant();

        switch (cmd)
        {
            case "media":
                if (args.Length < 2) return 1;
                byte mediaVk;
                if (!byte.TryParse(args[1], out mediaVk)) return 1;
                SendMediaKey(mediaVk);
                return 0;

            case "hotkey":
                if (args.Length < 2) return 1;
                byte[] vks = new byte[args.Length - 1];
                for (int i = 1; i < args.Length; i++)
                {
                    if (!byte.TryParse(args[i], out vks[i - 1])) return 1;
                }
                SendHotkey(vks);
                return 0;

            case "lock":
                return LockWorkStation() ? 0 : 1;

            case "sleep":
                return SetSuspendState(false, false, false) ? 0 : 1;

            case "display-off":
                SendMessage(new IntPtr(HWND_BROADCAST), WM_SYSCOMMAND, new IntPtr(SC_MONITORPOWER), new IntPtr(2));
                return 0;

            case "mic-mute":
                return ToggleMicMute();

            case "dark-mode":
                return ToggleDarkMode();

            case "empty-bin":
                // SHERB_NOCONFIRMATION (1) | SHERB_NOPROGRESSUI (2) | SHERB_NOSOUND (4)
                SHEmptyRecycleBin(IntPtr.Zero, null, 7);
                return 0;

            default:
                return 1;
        }
    }

    static int Main(string[] args)
    {
        if (args.Length == 0) return 1;

        // Low-latency persistent stdin/stdout daemon mode (~2-3 MB RAM, exits when stdin closes)
        if (args[0].ToLowerInvariant() == "daemon")
        {
            string line;
            while ((line = Console.In.ReadLine()) != null)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                int tabIdx = line.IndexOf('\t');
                string reqId = tabIdx >= 0 ? line.Substring(0, tabIdx) : "0";
                string cmdPart = tabIdx >= 0 ? line.Substring(tabIdx + 1) : line;
                string[] cmdArgs = cmdPart.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);

                int code = 1;
                string output = "";
                try
                {
                    code = ExecuteCommand(cmdArgs, out output);
                }
                catch (Exception ex)
                {
                    output = ex.Message;
                }

                Console.Out.WriteLine(reqId + "\t" + code + "\t" + (output ?? "").Replace("\r", " ").Replace("\n", " "));
                Console.Out.Flush();
            }
            return 0;
        }

        try
        {
            string output;
            return ExecuteCommand(args, out output);
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(ex.Message);
            return 1;
        }
    }
}
