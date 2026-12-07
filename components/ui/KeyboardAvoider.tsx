import { useKeyboardOverlap } from "@/hooks/useKeyboardOverlap";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

interface KeyboardAvoiderProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

function MeasuredAvoider({ children, style }: KeyboardAvoiderProps) {
  const { ref, onLayout, overlap } = useKeyboardOverlap();
  return (
    <View
      ref={ref}
      onLayout={onLayout}
      collapsable={false}
      style={[style, { paddingBottom: overlap }]}
    >
      {children}
    </View>
  );
}

/**
 * Keeps a full-height layout above the keyboard. Android pads only by what the
 * keyboard really covers, because the OS may already have resized the window.
 */
export function KeyboardAvoider({ children, style }: KeyboardAvoiderProps) {
  if (Platform.OS === "ios") {
    return (
      <KeyboardAvoidingView style={style} behavior="padding">
        {children}
      </KeyboardAvoidingView>
    );
  }
  return <MeasuredAvoider style={style}>{children}</MeasuredAvoider>;
}
