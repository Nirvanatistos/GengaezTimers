using System.Diagnostics;
using System.Text.RegularExpressions;

sealed class LiveStudioTunnel : IDisposable
{
    readonly SemaphoreSlim gate = new(1);
    Process? process;
    string? address;

    public string? Address => Volatile.Read(ref address);

    public async Task<string> Start(int port, CancellationToken cancellation)
    {
        await gate.WaitAsync(cancellation);
        try
        {
            if (Address is string existing) return existing;
            StopProcess();
            var start = new ProcessStartInfo("cloudflared")
            {
                UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardError = true, RedirectStandardOutput = true
            };
            var installed = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "WinGet", "Links", "cloudflared.exe");
            if (File.Exists(installed)) start.FileName = installed;
            foreach (var arg in new[] { "tunnel", "--no-autoupdate", "--url", $"http://127.0.0.1:{port}" })
                start.ArgumentList.Add(arg);
            var ready = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
            timeout.CancelAfter(TimeSpan.FromSeconds(30));
            var tunnel = new Process { StartInfo = start, EnableRaisingEvents = true };
            void ReadLine(object sender, DataReceivedEventArgs args)
            {
                var url = Regex.Match(args.Data ?? "", @"https://[a-z0-9-]+\.trycloudflare\.com\b");
                if (url.Success) ready.TrySetResult(url.Value);
            }
            tunnel.OutputDataReceived += ReadLine;
            tunnel.ErrorDataReceived += ReadLine;
            const string exited = "Cloudflare cerró el túnel. Comprueba la conexión y la configuración de cloudflared.";
            tunnel.Exited += (_, _) =>
            {
                if (ReferenceEquals(process, tunnel)) Volatile.Write(ref address, null);
                ready.TrySetException(new InvalidOperationException(exited));
            };
            try
            {
                tunnel.Start();
                process = tunnel;
                tunnel.BeginOutputReadLine();
                tunnel.BeginErrorReadLine();
                var generated = await ready.Task.WaitAsync(timeout.Token);
                Volatile.Write(ref address, generated);
                if (tunnel.HasExited) throw new InvalidOperationException(exited);
                return generated;
            }
            catch (System.ComponentModel.Win32Exception)
            {
                tunnel.Dispose();
                process = null;
                throw new InvalidOperationException("Instala cloudflared y vuelve a abrir Gengaez Timers para activar Live Studio.");
            }
            catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
            {
                StopProcess();
                throw new InvalidOperationException("Cloudflare no entregó un enlace HTTPS a tiempo.");
            }
            catch
            {
                StopProcess();
                throw;
            }
        }
        finally { gate.Release(); }
    }

    public async Task Stop()
    {
        await gate.WaitAsync();
        try { StopProcess(); }
        finally { gate.Release(); }
    }

    void StopProcess()
    {
        address = null;
        var tunnel = process;
        process = null;
        if (tunnel is null) return;
        if (!tunnel.HasExited)
            try { tunnel.Kill(); }
            catch (InvalidOperationException) when (tunnel.HasExited) { }
        tunnel.Dispose();
    }

    public void Dispose() => Stop().GetAwaiter().GetResult();

    public static bool CanRead(PathString path)
    {
        return Regex.IsMatch(path.Value ?? "",
            @"\A/(?:t/[0-9]+|api/t/[0-9]+|overlay\.js|clock\.js|podium\.(?:js|css))\z");
    }
}
