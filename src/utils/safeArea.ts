import { Platform, StatusBar } from 'react-native';

/**
 * Top inset that clears the status bar and camera cutout.
 * Android punch-hole devices often report a too-small inset, so we
 * enforce a floor and prefer StatusBar.currentHeight when larger.
 */
export function topSafePad(insetTop: number, extra = 8) {
  if (Platform.OS !== 'android') {
    return insetTop + extra;
  }
  const statusBar = StatusBar.currentHeight ?? 0;
  // Typical status bar ~24–28; punch-hole / tall cutouts need ~36–48.
  const floor = 36;
  return Math.max(insetTop, statusBar, floor) + extra;
}
