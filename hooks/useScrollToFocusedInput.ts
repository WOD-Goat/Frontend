import { useCallback, useEffect, useRef, type RefObject } from "react";
import {
  Keyboard,
  TextInput,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from "react-native";

/** Space kept between the focused field and the edges of the scroll area. */
const MARGIN = 16;
/** Lets layout settle before measuring. */
const DELAY_MS = 100;

/**
 * Keeps the focused TextInput of a ScrollView in view while the keyboard is
 * open. Spread `scrollProps` on the ScrollView and put `contentRef` on a View
 * that is its first child. Inputs outside that View are ignored.
 */
export function useScrollToFocusedInput(scrollRef: RefObject<ScrollView | null>) {
  const contentRef = useRef<View>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToFocused = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const content = contentRef.current;
      if (!input || !content || !Keyboard.isVisible()) return;
      input.measureLayout(
        content,
        (_x, y, _width, height) => {
          const viewTop = offset.current;
          const viewBottom = viewTop + viewportHeight.current;
          const top = y - MARGIN;
          const bottom = y + height + MARGIN;
          let next = viewTop;
          if (bottom > viewBottom) {
            // Never push the top of the field out of view.
            next = viewTop + Math.max(0, Math.min(bottom - viewBottom, top - viewTop));
          } else if (top < viewTop) {
            next = Math.max(0, top);
          }
          if (next !== viewTop) {
            scrollRef.current?.scrollTo({ y: next, animated: true });
          }
        },
        () => {},
      );
    }, DELAY_MS);
  }, [scrollRef]);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", scrollToFocused);
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [scrollToFocused]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);

  // Fires when the scroll area shrinks to make room for the keyboard.
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      viewportHeight.current = e.nativeEvent.layout.height;
      scrollToFocused();
    },
    [scrollToFocused],
  );

  return {
    contentRef,
    scrollProps: { onScroll, onLayout, scrollEventThrottle: 16 },
    scrollToFocused,
  };
}
