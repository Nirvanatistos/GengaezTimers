using System.Diagnostics;
using System.Text.RegularExpressions;

sealed class LiveStudioTunnel : IDisposable
{
    static readonly HttpClient ProbeClient = new() { Timeout = TimeSpan.FromSeconds(3) };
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
            var start = new ProcessStartInfo(Path.Combine(AppContext.BaseDirectory, "tools", "cloudflared", "cloudflared.exe"))
            {
                UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardError = true, RedirectStandardOutput = true
            };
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
                await WaitUntilReachable(generated, timeout.Token);
                Volatile.Write(ref address, generated);
                if (tunnel.HasExited) throw new InvalidOperationException(exited);
                return generated;
            }
            catch (System.ComponentModel.Win32Exception)
            {
                tunnel.Dispose();
                process = null;
                throw new InvalidOperationException("No se pudo iniciar el componente HTTPS incluido. Vuelve a instalar Gengaez Timers.");
            }
            catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
            {
                StopProcess();
                throw new InvalidOperationException("El enlace HTTPS de Cloudflare no respondió a tiempo. Vuelve a pulsar Copiar URL OBS.");
            }
            catch
            {
                StopProcess();
                throw;
            }
        }
        finally { gate.Release(); }
    }

    static async Task WaitUntilReachable(string origin, CancellationToken cancellation)
    {
        while (true)
        {
            try
            {
                using var response = await ProbeClient.GetAsync(origin + "/t/0", HttpCompletionOption.ResponseHeadersRead, cancellation);
                if (response.IsSuccessStatusCode && response.Content.Headers.ContentType?.MediaType == "text/html")
                    return;
            }
            catch (HttpRequestException) { }
            catch (OperationCanceledException) when (!cancellation.IsCancellationRequested) { }
            await Task.Delay(TimeSpan.FromSeconds(1), cancellation);
        }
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
