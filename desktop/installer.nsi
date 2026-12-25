Unicode True
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
Name "Vitra Leads"
OutFile "${OUTPUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\Vitra Leads"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
BrandingText "Vitra Leads · Clientes no mapa"
Icon "${APP_ICON}"
UninstallIcon "${APP_ICON}"
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1046 "ProductName" "Vitra Leads"
VIAddVersionKey /LANG=1046 "FileDescription" "Instalador do Vitra Leads para Windows"
VIAddVersionKey /LANG=1046 "FileVersion" "1.0.0"
VIAddVersionKey /LANG=1046 "LegalCopyright" "Vitra"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Vitra Leads no seu computador"
!define MUI_WELCOMEPAGE_TEXT "Instale o Vitra Leads para encontrar empresas e organizar seus contatos em uma janela própria.$\r$\n$\r$\nSeus dados ficam neste computador. Não é necessário entrar no ChatGPT.$\r$\n$\r$\nAs buscas de empresas precisam de internet e de uma chave de API configurada no aplicativo."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Vitra Leads instalado"
!define MUI_FINISHPAGE_TEXT "Abra o aplicativo e crie sua conta local no primeiro acesso.$\r$\n$\r$\nVocê pode importar um backup do painel web para trazer seus clientes."
!define MUI_FINISHPAGE_RUN "$INSTDIR\VitraLeads.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Vitra Leads"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
Function .onInit
 ${IfNot} ${RunningX64}
  MessageBox MB_ICONINFORMATION "Este instalador é destinado ao Windows de 64 bits."
  Abort
 ${EndIf}
 ${IfNot} ${AtLeastWin10}
  MessageBox MB_ICONINFORMATION "O Vitra Leads precisa do Windows 10 ou mais recente."
  Abort
 ${EndIf}
FunctionEnd
Section "Vitra Leads" SEC_MAIN
 IfFileExists "$INSTDIR\VitraLeads.exe" 0 +2
  ExecWait '"$INSTDIR\VitraLeads.exe" --stop'
 SetOutPath "$INSTDIR"
 File /r "${PAYLOAD_DIR}\*"
 WriteUninstaller "$INSTDIR\Desinstalar.exe"
 CreateDirectory "$SMPROGRAMS\Vitra Leads"
 CreateShortcut "$SMPROGRAMS\Vitra Leads\Vitra Leads.lnk" "$INSTDIR\VitraLeads.exe" "" "$INSTDIR\VitraLeads.exe" 0
 CreateShortcut "$DESKTOP\Vitra Leads.lnk" "$INSTDIR\VitraLeads.exe" "" "$INSTDIR\VitraLeads.exe" 0
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "DisplayName" "Vitra Leads"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "DisplayVersion" "1.0.0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "Publisher" "Vitra"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "UninstallString" '$\"$INSTDIR\Desinstalar.exe$\"'
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "DisplayIcon" "$INSTDIR\VitraLeads.exe"
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "NoModify" 1
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads" "NoRepair" 1
SectionEnd
Section "Uninstall"
 ExecWait '"$INSTDIR\VitraLeads.exe" --stop'
 Delete "$DESKTOP\Vitra Leads.lnk"
 RMDir /r "$SMPROGRAMS\Vitra Leads"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VitraLeads"
 RMDir /r "$INSTDIR"
 ; User data in $LOCALAPPDATA\VitraLeads is deliberately preserved.
SectionEnd
