import { useCallback, useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Keyboard,
  Platform,
  StatusBar,
  View,
  type KeyboardMetrics,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** The window resize and sheet slide-in can finish after the keyboard event. */
const REMEASURE_DELAYS_MS = [100, 350, 700];

/**
 * How much of a bottom-anchored view the keyboard covers.
 *
 * Attach `ref` and `onLayout` to a view whose bottom edge does not move when
 * padding is added to it, then use `overlap` as its bottom padding.
 *
 * Android may or may not resize the window itself (it depends on the OS version
 * and on whether the view is inside a Modal), so the overlap is measured: it is
 * 0 when the OS already moved the view above the keyboard. iOS never resizes,
 * so there it is simply the keyboard height.
 */
export function useKeyboardOverlap(enabled = true) {
  const ref = useRef<View>(null);
  const keyboard = useRef<KeyboardMetrics | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [overlap, setOverlap] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const { bottom: bottomInset } = useSafeAreaInsets();

  const measure = useCallback(() => {
    const metrics = keyboard.current;
    if (!metrics) return;
    if (Platform.OS === "ios") {
      setOverlap(metrics.height);
      return;
    }

    let keyboardTop = metrics.screenY;
    // Android 11+: if screenY does not account for the keyboard, derive the top
    // from its height (which excludes the navigation bar).
    const screenHeight = Dimensions.get("screen").height;
    if (Number(Platform.Version) >= 30 && keyboardTop > screenHeight - metrics.height + 1) {
      keyboardTop = screenHeight - metrics.height - bottomInset;
    }

    ref.current?.measureInWindow((_x, y, _width, height) => {
      if (!keyboard.current || !height) return;
      // measureInWindow starts below the status bar, screenY at the screen top.
      const bottom = y + height + (StatusBar.currentHeight ?? 0);
      setOverlap(Math.max(0, Math.round(bottom - keyboardTop)));
    });
  }, [bottomInset]);

  useEffect(() => {
    if (!enabled) return;

    const clearTimers = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    const show = (metrics: KeyboardMetrics) => {
      keyboard.current = metrics;
      setKeyboardVisible(true);
      clearTimers();
      measure();
      if (Platform.OS === "android") {
        timers.current = REMEASURE_DELAYS_MS.map((ms) => setTimeout(measure, ms));
      }
    };
    const hide = () => {
      keyboard.current = null;
      clearTimers();
      setKeyboardVisible(false);
      setOverlap(0);
    };

    const open = Keyboard.metrics();
    if (open) show(open);

    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => show(e.endCoordinates),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      hide,
    );
    return () => {
      showSub.remove();
      hideSub.remove();
      hide();
    };
  }, [enabled, measure]);

  return { ref, onLayout: measure, overlap, keyboardVisible };
}
