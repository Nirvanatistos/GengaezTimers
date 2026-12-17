record PodiumDesign
{
    public string Theme { get; init; } = "campeonato";
    public string Font { get; init; } = "Segoe UI";
    public PodiumText Place { get; init; } = new(50, 30, 48);
    public PodiumText Name { get; init; } = new(50, 49, 96);
    public PodiumText Time { get; init; } = new(50, 70, 48);

    public PodiumDesign Clean() => this with
    {
        Theme = Theme is "neon" or "editorial" or "campeonato" ? Theme : "campeonato",
        Font = Look.CleanFont(Font),
        Place = (Place ?? new(50, 30, 48)).Clean(),
        Name = (Name ?? new(50, 49, 96)).Clean(),
        Time = (Time ?? new(50, 70, 48)).Clean()
    };
}

record PodiumText(int X, int Y, int Size)
{
    public PodiumText Clean() => new(Math.Clamp(X, 8, 92), Math.Clamp(Y, 8, 92), Math.Clamp(Size, 20, 144));
}
