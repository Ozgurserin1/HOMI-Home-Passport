
#define MyAppName "HOMI"
#define MyAppVersion "1.0.0"
#define MyAppExeName "HOMI.exe"

[Setup]
AppId={{D4B83216-3A71-4E69-94A0-51E6A22C7F40}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher=HOMI
DefaultDirName={autopf}\HOMI
DefaultGroupName=HOMI
OutputDir=C:\HOMI_WINDOWS\installer
OutputBaseFilename=HOMI_Setup_v1.0.0
Compression=lzma
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
UninstallDisplayIcon={app}\HOMI.exe

[Files]
Source: "C:\HOMI_WINDOWS\release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\HOMI"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\HOMI"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch HOMI"; Flags: nowait postinstall skipifsilent
