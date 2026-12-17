using System.Globalization;
using System.Text;

record EventTemplate(Guid Id, string Name, string Theme, string DefaultAlignment, Look Look,
    PodiumDesign Podium, Dictionary<string, string> Keys, int NextParticipantNumber, TimerTemplate[] Timers)
{
    public static EventTemplate Capture(Race race, string name) => new(Guid.NewGuid(), name,
        race.Theme, race.DefaultAlignment, race.Look, race.Podium, new(race.Keys), race.NextParticipantNumber,
        race.Timers.Select(TimerTemplate.Capture).ToArray());

    public void Load(Race race)
    {
        race.Theme = Theme;
        race.DefaultAlignment = DefaultAlignment;
        race.Look = Look;
        race.Podium = Podium;
        race.Keys = new(Keys);
        race.Timers = Timers.Select(timer => timer.Create(race.NextId++)).ToList();
        race.NextParticipantNumber = NextParticipantNumber;
        race.EventName = Name;
    }
}

record TimerTemplate(string Name, string? Alignment, bool Down, long Initial, Look? Look, Dictionary<string, string> Keys)
{
    public static TimerTemplate Capture(TimerEntry timer) =>
        new(timer.Name, timer.Alignment, timer.Down, timer.Initial, timer.Look, new(timer.Keys));

    public TimerEntry Create(int id) => new()
    {
        Id = id, Name = Name, Alignment = Alignment, Down = Down, Initial = Initial, Look = Look, Keys = new(Keys)
    };
}

record RaceResult(Guid Id, string Name, DateTimeOffset Date, ResultEntry[] Entries)
{
    public byte[] Csv()
    {
        var csv = new StringBuilder("Lugar,Participante,Estado,Tiempo,Milisegundos\r\n");
        foreach (var entry in Entries)
        {
            var duration = entry.Elapsed is long ms ? TimeSpan.FromMilliseconds(ms) : (TimeSpan?)null;
            var time = duration is TimeSpan elapsed
                ? FormattableString.Invariant($"{(long)elapsed.TotalHours:00}:{elapsed.Minutes:00}:{elapsed.Seconds:00}.{elapsed.Milliseconds:000}")
                : "";
            var status = entry.State switch { "finished" => "Finalizado", "dnf" => "Abandono (DNF)", _ => "Ausente (DNS)" };
            csv.Append(entry.Place?.ToString(CultureInfo.InvariantCulture)).Append(',')
                .Append(CsvName(entry.Name)).Append(',').Append(status).Append(',').Append(time).Append(',')
                .Append(entry.Elapsed?.ToString(CultureInfo.InvariantCulture)).Append("\r\n");
        }
        return Encoding.UTF8.GetBytes("\ufeff" + csv);
    }

    static string CsvName(string name)
    {
        if (name.TrimStart().FirstOrDefault() is '=' or '+' or '-' or '@' || name.StartsWith('\t') || name.StartsWith('\r'))
            name = "'" + name;
        return "\"" + name.Replace("\"", "\"\"") + "\"";
    }
}

record ResultEntry(string Name, string State, int? Place, long? Elapsed);
record TemplateName(string Name);
