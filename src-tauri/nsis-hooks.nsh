; Always leave a visible, clickable uninstall shortcut in the Start Menu.
; The uninstaller itself (uninstall.exe) is generated in the install directory
; by Tauri's NSIS template.
!macro NSIS_HOOK_POSTINSTALL
  CreateShortcut "$SMPROGRAMS\卸载糯米桌宠.lnk" "$INSTDIR\uninstall.exe" "" "$INSTDIR\nuomi-pet.exe" 0
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "$SMPROGRAMS\卸载糯米桌宠.lnk"
!macroend
