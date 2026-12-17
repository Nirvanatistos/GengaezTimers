using System.Runtime.InteropServices;

sealed class Hotkeys : IDisposable
{
    readonly Thread thread;
    readonly TaskCompletionSource<Receiver> ready = new();
    public string[] Errors { get; private set; } = [];

    public Hotkeys(Action<int, string> dispatch)
    {
        thread = new Thread(() =>
        {
            using var receiver = new Receiver(dispatch);
            _ = receiver.Handle;
            ready.SetResult(receiver);
            Application.Run();
        }) { IsBackground = true };
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
    }

    public void Replace((int Timer, string Action, string Shortcut)[] bindings)
    {
        var receiver = ready.Task.GetAwaiter().GetResult();
        receiver.BeginInvoke(() => Errors = receiver.Replace(bindings));
    }

    public void Dispose()
    {
        var receiver = ready.Task.GetAwaiter().GetResult();
        receiver.Invoke(Application.ExitThread);
        thread.Join();
    }

    sealed class Receiver(Action<int, string> dispatch) : Control
    {
        readonly Dictionary<int, (int Timer, string Action)> commands = new();

        public string[] Replace((int Timer, string Action, string Shortcut)[] bindings)
        {
            foreach (int key in commands.Keys) UnregisterHotKey(Handle, key);
            commands.Clear();
            var errors = new List<string>();
            foreach (var binding in bindings)
            {
                if (string.IsNullOrWhiteSpace(binding.Shortcut)) continue;
                var parts = binding.Shortcut.Split('+', StringSplitOptions.TrimEntries);
                uint modifiers = 0x4000;
                bool valid = true;
                foreach (var part in parts[..^1])
                {
                    uint flag = part.ToLowerInvariant() switch { "alt" => 1, "ctrl" => 2, "shift" => 4, "win" => 8, _ => 0 };
                    valid &= flag != 0;
                    modifiers |= flag;
                }
                string last = parts[^1];
                if (last.Length == 1 && char.IsAsciiDigit(last[0])) last = "D" + last;
                valid &= Enum.TryParse<Keys>(last, true, out var key) && (uint)key is > 0 and <= 254;
                valid &= binding.Action is "start" or "pause" or "stop" or "reset";
                int id = commands.Count + 1;
                if (valid && RegisterHotKey(Handle, id, modifiers, (uint)key))
                    commands.Add(id, (binding.Timer, binding.Action));
                else errors.Add($"Atajo no disponible: {binding.Shortcut} ({(binding.Timer == 0 ? "todos" : binding.Timer)})");
            }
            return errors.ToArray();
        }

        protected override void WndProc(ref Message message)
        {
            if (message.Msg == 0x0312 && commands.TryGetValue(message.WParam.ToInt32(), out var command))
                dispatch(command.Timer, command.Action);
            base.WndProc(ref message);
        }

        [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr window, int id);
    }
}
