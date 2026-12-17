using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Security.Cryptography;
using System.Text.Json;

var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GengaezTimers");
data = Environment.GetEnvironmentVariable("GENGAEZ_TIMERS_DATA") ?? data;
Directory.CreateDirectory(data);
var updates = new Updates(data);
var activate = updates.PrepareLaunch(args);
var audio = Path.Combine(data, "audio");
Directory.CreateDirectory(audio);
var stateFile = Path.Combine(data, "race.json");
var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
var race = File.Exists(stateFile)
    ? JsonSerializer.Deserialize<Race>(File.ReadAllText(stateFile), options)!
    : new Race();
race.UpgradeAppearance();
if (race.NextParticipantNumber < 1)
    race.NextParticipantNumber = race.Timers.Count == 0 ? 1 : race.NextId;
var gate = new object();
var clock = Stopwatch.StartNew();
var events = new List<RaceEvent>();
long sequence = 0;
var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
var port = int.TryParse(Environment.GetEnvironmentVariable("GENGAEZ_TIMERS_PORT"), out int requestedPort)
    && requestedPort is > 0 and <= 65535 ? requestedPort : 8765;
var local = $"http://127.0.0.1:{port}";
var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ContentRootPath = AppContext.BaseDirectory });
builder.WebHost.UseUrls((args.Contains("--lan") ? "http://0.0.0.0:" : "http://127.0.0.1:") + port);
var app = builder.Build();
var hotkeys = new Hotkeys(Apply);

void Save()
{
    var temporary = stateFile + ".tmp";
    File.WriteAllText(temporary, JsonSerializer.Serialize(race, options));
    File.Move(temporary, stateFile, true);
}

void AddEvent(string kind, string name = "", int place = 0, long value = 0, Look? style = null)
{
    var sound = kind == "start" ? "start" : place.ToString();
    events.Add(new(++sequence, kind, name, place, value, style,
        File.Exists(Path.Combine(audio, sound)) ? sound : null));
    if (events.Count > 256) events.RemoveAt(0);
}

void Apply(int id, string action)
{
    lock (gate)
    {
        var now = clock.ElapsedMilliseconds;
        var targets = race.Timers.Where(t => id == 0 || t.Id == id).ToArray();
        var started = targets.Any(t => t.State == "ready");
        foreach (var timer in targets)
        {
            switch (action)
            {
                case "start" when timer.State is "ready" or "paused" or "held" or "confirm":
                    timer.Started = now;
                    timer.RuntimeState = "running";
                    break;
                case "pause" when timer.State == "running":
                    timer.Freeze(now, "paused");
                    break;
                case "stop" when timer.State is "running" or "paused" or "held":
                    timer.Freeze(now, "confirm");
                    break;
                case "cancel" when timer.State == "confirm":
                    timer.RuntimeState = "held";
                    break;
                case "finish" when id != 0 && timer.State == "confirm":
                    timer.Place = ++race.Place;
                    timer.RuntimeState = "finished";
                    AddEvent("finish", timer.Name, timer.Place, timer.Value(now), timer.Look ?? race.Look);
                    break;
                case "reset":
                    timer.RuntimeState = "ready";
                    timer.Elapsed = 0;
                    timer.Place = 0;
                    break;
            }
        }
        if (action == "start" && started) AddEvent("start");
        if (action == "reset" && id == 0) ResetResults();
        Save();
    }
}

void ResetResults()
{
    race.Place = 0;
    events.Clear();
    AddEvent("reset");
}

bool Authorized(HttpRequest request) => request.Headers["X-Race-Key"] == token;
app.Use(async (context, next) =>
{
    var host = context.Request.Host.Host;
    if (host != "localhost" && !IPAddress.TryParse(host, out _))
    {
        context.Response.StatusCode = 400;
        return;
    }
    await next(context);
});
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = context =>
    {
        if (Path.GetExtension(context.File.Name) is ".html" or ".js" or ".css")
            context.Context.Response.Headers.CacheControl = "no-cache";
    }
});
string BrandLogo()
{
    var selectedLogo = Path.Combine(data, "logo.png");
    return File.Exists(selectedLogo)
        ? selectedLogo
        : Path.Combine(app.Environment.WebRootPath, "assets", "gengaez-logo.png");
}

app.MapGet("/brand-logo.png", () => Results.File(BrandLogo(), "image/png"));
app.MapGet("/startup-logo.png", () =>
{
    var selectedSplash = Path.Combine(data, "splash.png");
    if (File.Exists(selectedSplash)) return Results.File(selectedSplash, "image/png");

    // Previous installers and updates preserved the splash in the application directory.
    const string previousDefault = "A812435B4A520EB9AB450D49A760729E4393D20C361B37BA82E4EE04F1689A06";
    var previousSplash = Path.Combine(app.Environment.WebRootPath, "assets", "splash.png");
    if (File.Exists(previousSplash))
    {
        using var stream = File.OpenRead(previousSplash);
        if (Convert.ToHexString(SHA256.HashData(stream)) != previousDefault)
            return Results.File(previousSplash, "image/png");
    }
    return Results.File(BrandLogo(), "image/png");
});
app.MapPost("/api/pin", (HttpContext ctx) =>
{
    if (!Authorized(ctx.Request) || !IPAddress.IsLoopback(ctx.Connection.RemoteIpAddress!)) return Results.Unauthorized();
    return PanelPin.Toggle() is bool pinned ? Results.Json(new { pinned }) : Results.Conflict();
});
app.MapGet("/api/update", async (HttpContext ctx) =>
{
    if (!Authorized(ctx.Request) || !IPAddress.IsLoopback(ctx.Connection.RemoteIpAddress!)) return Results.Unauthorized();
    try { return Results.Json(new { tag = (await updates.Check())?.Tag }); }
    catch (HttpRequestException) { return Results.StatusCode(502); }
});
app.MapPost("/api/update", async (HttpContext ctx) =>
{
    if (!Authorized(ctx.Request) || !IPAddress.IsLoopback(ctx.Connection.RemoteIpAddress!)) return Results.Unauthorized();
    try
    {
        var release = await updates.Check();
        if (release is null) return Results.NotFound();
        lock (gate)
            if (race.Timers.Any(t => t.State != "ready")) return Results.Conflict();
        await updates.Install(args, release);
        ctx.Response.OnCompleted(() =>
        {
            app.Lifetime.StopApplication();
            return Task.CompletedTask;
        });
        return Results.Ok();
    }
    catch (Exception error)
    {
        Console.Error.WriteLine(error.Message);
        return Results.StatusCode(502);
    }
});
app.MapGet("/", () => Results.Redirect("/panel.html"));
app.MapGet("/t/{id:int}", () => Results.File(Path.Combine(app.Environment.WebRootPath, "overlay.html"), "text/html; charset=utf-8"));
app.MapGet("/podio", () => Results.File(Path.Combine(app.Environment.WebRootPath, "overlay.html"), "text/html; charset=utf-8"));
app.MapGet("/api/pair", (HttpContext ctx) =>
{
    if (!IPAddress.IsLoopback(ctx.Connection.RemoteIpAddress!)) return Results.Unauthorized();
    var addresses = args.Contains("--lan")
        ? NetworkInterface.GetAllNetworkInterfaces()
            .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
            .SelectMany(n => n.GetIPProperties().UnicastAddresses)
            .Where(a => a.Address.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork)
            .Select(a => $"http://{a.Address}:{port}/#key={token}").ToArray()
        : [];
    return Results.Json(new { token, addresses });
});
app.MapGet("/api/state", (HttpRequest req) =>
{
    if (!Authorized(req)) return Results.Unauthorized();
    lock (gate)
    {
        var now = clock.ElapsedMilliseconds;
        return Results.Json(new { race, timers = race.Timers.Select(t => View(t, now)).ToArray(), hotkeyErrors = hotkeys.Errors });
    }
});
app.MapGet("/api/t/{id:int}", (int id) =>
{
    lock (gate)
    {
        var timer = race.Timers.Find(t => t.Id == id);
        return timer is null ? Results.NotFound() : Results.Json(View(timer, clock.ElapsedMilliseconds));
    }
});
app.MapGet("/api/events", (long? after) =>
{
    lock (gate)
        return Results.Json(new { sequence, podium = race.Podium, events = after is null ? [] : events.Where(e => e.Sequence > after).ToArray() });
});
app.MapGet("/audio/{name}", (string name) =>
{
    if (!ValidAudio(name) || !File.Exists(Path.Combine(audio, name))) return Results.NotFound();
    return Results.File(Path.Combine(audio, name), enableRangeProcessing: true);
});
app.MapPost("/api/audio/{name}", async (HttpRequest req, string name) =>
{
    if (!Authorized(req)) return Results.Unauthorized();
    if (!ValidAudio(name) || req.ContentLength is not (> 0 and <= 20_000_000)) return Results.BadRequest();
    var temporary = Path.Combine(audio, Guid.NewGuid().ToString("N"));
    try
    {
        await using (var stream = File.Create(temporary)) await req.Body.CopyToAsync(stream);
        File.Move(temporary, Path.Combine(audio, name), true);
        return Results.Ok();
    }
    finally { File.Delete(temporary); }
});
app.MapDelete("/api/audio/{name}", (HttpRequest req, string name) =>
{
    if (!Authorized(req)) return Results.Unauthorized();
    if (!ValidAudio(name)) return Results.BadRequest();
    File.Delete(Path.Combine(audio, name));
    return Results.Ok();
});
app.MapPost("/api/action", (HttpRequest req, Command command) =>
{
    if (!Authorized(req)) return Results.Unauthorized();
    if (command.Action == "clear")
    {
        if (command.Id != 0) return Results.BadRequest();
        lock (gate)
        {
            race.Timers.Clear();
            race.NextParticipantNumber = 1;
            ResetResults();
            UpdateHotkeys();
            Save();
        }
        return Results.Ok();
    }
    if (command.Action is not ("start" or "pause" or "stop" or "cancel" or "finish" or "reset"))
        return Results.BadRequest();
    Apply(command.Id, command.Action);
    return Results.Ok();
});
app.MapPost("/api/settings", (HttpRequest req, Settings settings) =>
{
    if (!Authorized(req)) return Results.Unauthorized();
    if (settings.Count is < 0 or > 1000) return Results.BadRequest();
    lock (gate)
    {
        if (settings.Remove is int remove)
        {
            if (race.Timers.Count == 1) return Results.BadRequest();
            race.Timers.RemoveAll(t => t.Id == remove); UpdateHotkeys();
        }
        if (settings.Count is int count)
            while (race.Timers.Count < count)
            {
                int id = race.NextId++;
                int number = race.NextParticipantNumber++;
                race.Timers.Add(new TimerEntry { Id = id, Name = $"Participante {number}" });
            }
        if (settings.Theme is "claro" or "oscuro" or "bosque" or "oceano" or "crepusculo" or "lavanda" or "terracota" or "arena" or "grafito" or "aurora") race.Theme = settings.Theme;
        if (settings.Podium is not null) race.Podium = settings.Podium.Clean();
        if (settings.DefaultAlignment is "left" or "center" or "right") race.DefaultAlignment = settings.DefaultAlignment;
        if (settings.Look is not null)
        {
            race.Look = settings.Look.Clean();
            if (settings.ApplyAll)
                foreach (var entry in race.Timers) entry.Look = null;
        }
        var timer = race.Timers.Find(t => t.Id == settings.Id);
        if (settings.Keys is not null)
        {
            if (settings.Id == 0) race.Keys = settings.Keys;
            else if (timer is not null) timer.Keys = settings.Keys;
            UpdateHotkeys();
        }
        if (timer is not null)
        {
            if (!string.IsNullOrWhiteSpace(settings.Name)) timer.Name = settings.Name.Trim()[..Math.Min(settings.Name.Trim().Length, 80)];
            if (settings.Alignment == "inherit") timer.Alignment = null;
            else if (settings.Alignment is "left" or "center" or "right") timer.Alignment = settings.Alignment;
            if (settings.Inherit) timer.Look = null;
            if (settings.TimerLook is not null) timer.Look = settings.TimerLook.Clean();
            if (timer.State == "ready")
            {
                if (settings.Down is bool down) timer.Down = down;
                if (settings.Initial is long initial) timer.Initial = Math.Clamp(initial, -3599999999, 3599999999);
            }
        }
        Save();
        return Results.Ok();
    }
});

object View(TimerEntry timer, long now) => new
{
    timer.Id, timer.Name, timer.State, timer.Place, timer.Down,
    alignment = timer.Alignment ?? race.DefaultAlignment,
    value = timer.Value(now), look = timer.Look ?? race.Look
};
static bool ValidAudio(string name) => name == "start" || int.TryParse(name, out var n) && n > 0 && n.ToString() == name;
void UpdateHotkeys() => hotkeys.Replace(race.Keys.Select(k => (0, k.Key, k.Value))
    .Concat(race.Timers.SelectMany(t => t.Keys.Select(k => (t.Id, k.Key, k.Value)))).ToArray());

try
{
    app.Start();
    if (activate is not null) updates.Activate(activate);
    UpdateHotkeys();
    Console.WriteLine($"Gengaez Timers: {local} | Ctrl+C para cerrar");
    if (!args.Contains("--no-browser"))
        Process.Start(new ProcessStartInfo($"{local}/panel.html?v={typeof(Race).Assembly.GetName().Version}") { UseShellExecute = true });
    app.WaitForShutdown();
}
finally { hotkeys.Dispose(); }

record Command(int Id, string Action);
record RaceEvent(long Sequence, string Kind, string Name, int Place, long Value, Look? Look, string? Sound);
record Settings(int Id, int? Count, int? Remove, string? Theme, Look? Look, bool ApplyAll,
    Look? TimerLook, bool Inherit, string? Name, bool? Down, long? Initial, Dictionary<string,string>? Keys,
    string? Alignment, PodiumDesign? Podium, string? DefaultAlignment);

class Race
{
    public List<TimerEntry> Timers { get; set; } = [new() { Id = 1, Name = "Participante 1" }];
    public int AppearanceVersion { get; set; }
    public PodiumDesign Podium { get; set; } = new();

    public void UpgradeAppearance()
    {
        if (AppearanceVersion != 0) return;
        var original = new Look { Color = "#65dabc", Finished = "#ffcf66", Decimals = 2 };
        if (Look == original) Look = new();
        AppearanceVersion = 1;
    }

    public int NextId { get; set; } = 2;
    public int NextParticipantNumber { get; set; }
    public string Theme { get; set; } = "oscuro";
    public string DefaultAlignment { get; set; } = "center";
    public Look Look { get; set; } = new();
    public Dictionary<string, string> Keys { get; set; } = new();
    [System.Text.Json.Serialization.JsonIgnore] public int Place { get; set; }
}

class TimerEntry
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Alignment { get; set; }
    public bool Down { get; set; }
    public long Initial { get; set; }
    public Look? Look { get; set; }
    public Dictionary<string, string> Keys { get; set; } = new();
    public string State => RuntimeState;
    [System.Text.Json.Serialization.JsonIgnore] public string RuntimeState { get; set; } = "ready";
    public int Place;
    public long Elapsed;
    public long Started;
    public long Value(long now) => (Down ? Initial : 0) + (Down ? -1 : 1) * Total(now);
    long Total(long now) => Elapsed + (State == "running" ? now - Started : 0);
    public void Freeze(long now, string state)
    {
        Elapsed = Total(now);
        RuntimeState = state;
    }
}

record Look
{
    public string Color { get; init; } = "#a9eb9e";
    public string Finished { get; init; } = "#ffd352";
    public string Font { get; init; } = "Consolas";
    public int Size { get; init; } = 60;
    public bool Hours { get; init; } = true;
    public bool Minutes { get; init; } = true;
    public bool Seconds { get; init; } = true;
    public int Decimals { get; init; }
    public Look Clean() => this with
    {
        Color = Hex(Color, "#a9eb9e"), Finished = Hex(Finished, "#ffd352"),
        Font = CleanFont(Font),
        Size = Math.Clamp(Size, 12, 320), Decimals = Math.Clamp(Decimals, 0, 3),
        Seconds = Seconds || !Hours && !Minutes && Decimals == 0
    };
    public static string CleanFont(string font) =>
        font is "Consolas" or "Arial" or "Segoe UI" or "Verdana" or "Georgia" or "Impact"
            or "Courier New" or "Trebuchet MS" or "Bahnschrift" or "Palatino Linotype" ? font : "Consolas";

    static string Hex(string input, string fallback) =>
        input is { Length: 7 } && input[0] == '#' && input[1..].All(Uri.IsHexDigit) ? input : fallback;
}
