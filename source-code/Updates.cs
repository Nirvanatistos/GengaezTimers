using System.Diagnostics;
using System.IO.Compression;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

sealed class Updates(string data)
{
    const string AssetName = "GengaezTimers-win-x64.zip";
    static readonly HttpClient Client = new() { Timeout = TimeSpan.FromMinutes(5) };
    static readonly Version Current = Assembly.GetExecutingAssembly().GetName().Version!;
    readonly SemaphoreSlim install = new(1, 1);
    string Marker => Path.Combine(data, "active-release.txt");
    string Versions => Path.Combine(data, "versions");

    public string? PrepareLaunch(string[] args)
    {
        int wait = Array.IndexOf(args, "--after-update");
        if (wait >= 0)
        {
            try
            {
                using var previous = Process.GetProcessById(int.Parse(args[wait + 1]));
                previous.WaitForExit(30000);
                if (!previous.HasExited) throw new InvalidOperationException("La versión anterior sigue abierta.");
            }
            catch (ArgumentException) { }
            return AppContext.BaseDirectory;
        }
        if (!args.Contains("--ignore-installed") && File.Exists(Marker))
        {
            var directory = File.ReadAllText(Marker).Trim();
            var target = Path.GetFullPath(Path.Combine(directory, "GengaezTimers.exe"));
            if (target.StartsWith(Path.GetFullPath(Versions) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)
                && !string.Equals(target, Environment.ProcessPath, StringComparison.OrdinalIgnoreCase)
                && !string.Equals(directory.TrimEnd(Path.DirectorySeparatorChar), AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar), StringComparison.OrdinalIgnoreCase)
                && File.Exists(target)
                && Version.TryParse(FileVersionInfo.GetVersionInfo(target).FileVersion, out var installed)
                && installed > Current)
            {
                Launch(target, args);
                Environment.Exit(0);
            }
        }
        return null;
    }

    public void Activate(string directory)
    {
        string temp = Marker + ".tmp";
        File.WriteAllText(temp, directory);
        File.Move(temp, Marker, true);
    }

    public async Task<Release?> Check(CancellationToken stopping)
    {
        var repoFile = Path.Combine(AppContext.BaseDirectory, "github-repo.txt");
        if (!File.Exists(repoFile)) return null;
        var repo = (await File.ReadAllTextAsync(repoFile, stopping)).Trim();
        if (!Regex.IsMatch(repo, @"\A[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\z")) return null;
        using var request = new HttpRequestMessage(HttpMethod.Get, $"https://api.github.com/repos/{repo}/releases/latest");
        request.Headers.UserAgent.ParseAdd("GengaezTimers");
        using var response = await Client.SendAsync(request, stopping);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound) return null;
        response.EnsureSuccessStatusCode();
        var release = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: stopping);
        var tag = release.GetProperty("tag_name").GetString() ?? "";
        if (!Regex.IsMatch(tag, @"\Av\d+\.\d+\.\d+\z") ||
            !Version.TryParse(tag[1..] + ".0", out var version) || version <= Current) return null;
        foreach (var asset in release.GetProperty("assets").EnumerateArray())
        {
            if (asset.GetProperty("name").GetString() != AssetName ||
                !asset.TryGetProperty("digest", out var value)) continue;
            var digest = value.GetString();
            var url = asset.GetProperty("browser_download_url").GetString();
            if (digest is not null && Regex.IsMatch(digest, @"\Asha256:[0-9a-fA-F]{64}\z")
                && url == $"https://github.com/{repo}/releases/download/{tag}/{AssetName}")
                return new Release(tag, url, digest[7..]);
        }
        return null;
    }

    public async Task<bool> Install(string[] args, Release release, Func<Action, bool> tryLaunch, CancellationToken stopping)
    {
        if (!await install.WaitAsync(0, stopping)) throw new InvalidOperationException("Ya hay una actualización en curso.");
        Directory.CreateDirectory(Versions);
        var staging = Path.Combine(Versions, Guid.NewGuid().ToString("N"));
        var archive = staging + ".zip";
        try
        {
            using var download = await Client.GetAsync(release.Url, HttpCompletionOption.ResponseHeadersRead, stopping);
            download.EnsureSuccessStatusCode();
            await using (var output = File.Create(archive)) await download.Content.CopyToAsync(output, stopping);
            await using (var input = File.OpenRead(archive))
            {
                var expected = Convert.FromHexString(release.Hash);
                var actual = await SHA256.HashDataAsync(input, stopping);
                if (!CryptographicOperations.FixedTimeEquals(expected, actual))
                    throw new InvalidDataException("La descarga no coincide con el SHA-256 de GitHub.");
            }
            ZipFile.ExtractToDirectory(archive, staging);
            string program = Path.Combine(staging, "GengaezTimers.exe");
            if (!File.Exists(program) || !File.Exists(Path.Combine(staging, "wwwroot", "panel.html")))
                throw new InvalidDataException("El paquete no contiene el programa completo.");
            string folder = Path.Combine(Versions, release.Tag + "-" + Guid.NewGuid().ToString("N")[..8]);
            Directory.Move(staging, folder);
            var previousSplash = Path.Combine(AppContext.BaseDirectory, "wwwroot", "assets", "splash.png");
            if (File.Exists(previousSplash))
            {
                var assets = Directory.CreateDirectory(Path.Combine(folder, "wwwroot", "assets"));
                File.Copy(previousSplash, Path.Combine(assets.FullName, "splash.png"), true);
            }
            var launchArgs = args.Contains("--lan") ? new[] { "--lan" } : [];
            var forwarded = launchArgs.Concat(args.Where(arg => arg is "--no-browser" or "--no-auto-update"));
            bool started = tryLaunch(() =>
                Launch(Path.Combine(folder, "GengaezTimers.exe"), [..forwarded, "--after-update", Environment.ProcessId.ToString()]));
            if (!started) Directory.Delete(folder, true);
            return started;
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, true);
            if (File.Exists(archive)) File.Delete(archive);
            install.Release();
        }
    }

    static void Launch(string exe, string[] args)
    {
        var info = new ProcessStartInfo(exe) { WorkingDirectory = Path.GetDirectoryName(exe)! };
        foreach (var arg in args) info.ArgumentList.Add(arg);
        Process.Start(info);
    }

    public record Release(string Tag, string Url, string Hash);
}
