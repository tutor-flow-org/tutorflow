export const CABINET_UI_PREVIEW_PATH = "/teacher/ui";

export function isCabinetUiPreview(pathname: string, demo: boolean) {
  return demo && pathname === CABINET_UI_PREVIEW_PATH;
}
