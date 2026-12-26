; ==================================================================
;  assignlite 安装脚本（Inno Setup 6）
; ------------------------------------------------------------------
;  打包前先出 release 版 exe：
;      npm run tauri build -- --no-bundle
;  WebView2 运行时（Win10 需要，Win11 自带）：下载引导程序放到本目录
;      https://go.microsoft.com/fwlink/p/?LinkId=2124703
;  然后在本目录执行：
;      iscc assignlite.iss
;
;  产物：installer\Output\Setup-assignlite-0.1.0.exe
;
;  安装目录默认放在「当前用户」下（不需要管理员权限）：
;      %LOCALAPPDATA%\Programs\assignlite
;  这样 data 文件夹就能紧挨着 exe 写（用户标准：Windows 下
;  在应用目录里建 data），程序也不会因为 Program Files 不可写
;  而把数据挪到别处。
; ==================================================================

#define AppName        "assignlite"
#define AppVersion     "0.1.0"
#define AppPublisher   "sectl"
#define AppExeName     "assignlite.exe"

[Setup]
AppId={{7C4B1E22-9E0B-4E5C-9B77-2A5F1C0D3E41}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\{#AppName}
DefaultGroupName={#AppName}
; 当前用户安装，不用管理员
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
; 64 位系统装到 64 位目录
ArchitecturesInstallIn64BitMode=x64compatible
ArchitecturesAllowed=x64compatible
DisableProgramGroupPage=yes
OutputDir=Output
OutputBaseFilename=Setup-{#AppName}-{#AppVersion}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\{#AppExeName}
AppMutex=assignlite-app

[Languages]
Name: "chinese"; MessagesFile: "compiler:Default.isl"

[Tasks]
; WebView2 运行时：Windows 11 自带，Win10 多数也有。
; 没装的话需要补一个运行时，这里默认随安装包带上在线安装器。
Name: "webview2"; Description: "安装 Microsoft Edge WebView2 运行时（Windows 10 需要）"; \
  GroupDescription: "附加任务:"; Flags: unchecked

[Files]
; 主程序：Tauri 打出来的 release exe
Source: "..\target\release\AssignSticker2.exe"; DestDir: "{app}"; DestName: "{#AppExeName}"; \
  Flags: ignoreversion
; 图标
Source: "..\icons\icon.ico"; DestDir: "{app}"; Flags: ignoreversion
; WebView2 运行时（在线引导程序，体积小；放到本目录下，名字 WebView2Setup.exe）
Source: "WebView2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; \
  Check: NeedsWebView2

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{tmp}\WebView2Setup.exe"; Parameters: "/silent /install"; \
  StatusMsg: "正在安装 WebView2 运行时..."; Tasks: webview2; \
  Flags: waituntilterminated
Filename: "{app}\{#AppExeName}"; Description: "启动 {#AppName}"; \
  Flags: nowait postinstall skipifsilent

[Code]
{ 是否缺 WebView2：注册表里查不到已安装的运行时就算缺 }
function NeedsWebView2: Boolean;
var
  Version: string;
begin
  Result := not RegQueryStringValue(HKLM,
    'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'pv', Version) and
           not RegQueryStringValue(HKLM,
    'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'pv', Version);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    { data 文件夹由程序首次启动时自动创建，这里先占个位也可以 }
    CreateDir(ExpandConstant('{app}\data'));
    CreateDir(ExpandConstant('{app}\data\homeworks'));
  end;
end;
