#ifndef AppVersion
  #define AppVersion "0.2.0"
#endif

[Setup]
AppId={{DB954AC3-32A8-4527-905A-A36D88273645}
AppName=Gengaez Timers
AppVersion={#AppVersion}
AppPublisher=Gengaez Productions
DefaultDirName={localappdata}\Programs\Gengaez Timers
DefaultGroupName=Gengaez Timers
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\GengaezTimers.exe
OutputDir=..\dist
OutputBaseFilename=GengaezTimers-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
CloseApplicationsFilter=GengaezTimers.exe
RestartApplications=no
DisableProgramGroupPage=yes

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "Crear un acceso directo en el escritorio"; GroupDescription: "Accesos directos adicionales:"; Flags: unchecked

[Files]
Source: "bin\installer-package\*"; DestDir: "{app}"; Excludes: "\wwwroot\assets\splash.png"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "bin\installer-package\wwwroot\assets\splash.png"; DestDir: "{app}\wwwroot\assets"; Flags: ignoreversion onlyifdoesntexist

[Icons]
Name: "{group}\Gengaez Timers"; Filename: "{app}\GengaezTimers.exe"; WorkingDir: "{app}"
Name: "{group}\Gengaez Timers - Red local"; Filename: "{app}\GengaezTimers.exe"; Parameters: "--lan"; WorkingDir: "{app}"
Name: "{group}\Desinstalar Gengaez Timers"; Filename: "{uninstallexe}"
Name: "{userdesktop}\Gengaez Timers"; Filename: "{app}\GengaezTimers.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\GengaezTimers.exe"; Description: "Abrir Gengaez Timers"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: files; Name: "{localappdata}\GengaezTimers\active-release.txt"
Type: filesandordirs; Name: "{localappdata}\GengaezTimers\versions"
