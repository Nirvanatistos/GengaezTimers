using System.Runtime.InteropServices;
using System.Text;

static class PanelPin
{
    public static bool? Toggle()
    {
        var window = GetForegroundWindow();
        var title = new StringBuilder(512);
        GetWindowText(window, title, title.Capacity);
        if (!title.ToString().Contains("Gengaez Timers", StringComparison.Ordinal)) return null;
        bool pinned = (GetWindowLong(window, -20) & 8) == 0;
        return SetWindowPos(window, new IntPtr(pinned ? -1 : -2), 0, 0, 0, 0, 0x13) ? pinned : null;
    }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder title, int size);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
}
