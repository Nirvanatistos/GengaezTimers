#ifndef AppVersion
  #define AppVersion "0.3.6"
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
SetupIconFile=wwwroot\assets\gengaez-timers.ico
UninstallDisplayIcon={app}\GengaezTimers.exe
OutputDir=..\dist
OutputBaseFilename=GengaezTimers-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
CloseApplicationsFilter=GengaezTimers.exe,cloudflared.exe
RestartApplications=no
DisableProgramGroupPage=yes

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "Crear un acceso directo en el escritorio"; GroupDescription: "Accesos directos adicionales:"; Flags: unchecked

[Files]
Source: "prepare-maintenance.ps1"; Flags: dontcopy
Source: "prepare-maintenance.ps1"; DestDir: "{app}"; DestName: "maintenance.ps1"; Flags: ignoreversion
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


[Code]

function RunMaintenance(ScriptPath: String; Purge: Boolean): Boolean;
var
  Args: String;
  Status: Integer;
begin
  Args := '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File ' +
    AddQuotes(ScriptPath) + ' -InstallDirectory ' + AddQuotes(ExpandConstant('{app}'));
  if Purge then Args := Args + ' -Purge';
  Result := Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    Args, '', SW_HIDE, ewWaitUntilTerminated, Status) and (Status = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  ExtractTemporaryFile('prepare-maintenance.ps1');
  Result := '';
  if not RunMaintenance(ExpandConstant('{tmp}\prepare-maintenance.ps1'), False) then
    Result := 'No se pudo cerrar Gengaez Timers. Cierra el programa y vuelve a intentar.';
end;

function InitializeUninstall(): Boolean;
begin
  Result := RunMaintenance(ExpandConstant('{app}\maintenance.ps1'), False);
  if not Result then
    SuppressibleMsgBox('No se pudo preparar la desinstalación. Cierra Gengaez Timers y vuelve a intentar.',
      mbError, MB_OK, IDOK);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if (CurUninstallStep = usUninstall) and (not UninstallSilent) then
    if MsgBox('¿Quieres borrar también los ajustes, sonidos y logo de Gengaez Timers?' + #13#10 +
      'Elige No si quieres conservarlos para una reinstalación.',
      mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        if not RunMaintenance(ExpandConstant('{app}\maintenance.ps1'), True) then
          MsgBox('No se pudieron borrar los datos personales. La desinstalación del programa continúa.',
            mbInformation, MB_OK);
end;
