import { useState, useCallback, useEffect, useMemo } from "react";
import { View, StyleSheet, Text, TouchableOpacity, Animated, Easing } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAccessibilitySettings } from "../context/AccessibilityContext";
import { highContrastColors } from "../theme/accessibility";

export function useToast() {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "info", duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const hideToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const success = useCallback((msg, dur) => showToast(msg, "success", dur), [showToast]);
  const error = useCallback((msg, dur) => showToast(msg, "error", dur), [showToast]);
  const warning = useCallback((msg, dur) => showToast(msg, "warning", dur), [showToast]);
  const info = useCallback((msg, dur) => showToast(msg, "info", dur), [showToast]);

  return { toasts, showToast, hideToast, success, error, warning, info };
}

function AnimatedToast({ message, type, onPress }) {
  const fadeAnim = useMemo(() => new Animated.Value(0), []);
  const translateAnim = useMemo(() => new Animated.Value(-50), []);
  const { reduceMotion, highContrast } = useAccessibilitySettings();

  useEffect(() => {
    if (reduceMotion) {
      fadeAnim.setValue(1);
      translateAnim.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.timing(translateAnim, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, reduceMotion, translateAnim]);

  const dismiss = () => {
    if (reduceMotion) {
      onPress();
      return;
    }

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(translateAnim, {
        toValue: -50,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => finished && onPress());
  };

  const bgColor = {
    success: "#1f6f5b",
    error: "#c23a3a",
    warning: "#c2643d",
    info: "#4338ca",
  }[type];
  const backgroundColor = highContrast
    ? highContrastColors.background
    : bgColor;

  const iconName = {
    success: "checkmark-circle-outline",
    error: "alert-circle-outline",
    warning: "alert-outline",
    info: "information-circle-outline",
  }[type];

  return (
    <Animated.View
      style={[
        styles.toast,
          { backgroundColor },
          highContrast && styles.highContrastToast,
          { opacity: fadeAnim, transform: [{ translateY: translateAnim }] },
        ]}
    >
        <Ionicons
          name={iconName}
          size={20}
          color={highContrast ? highContrastColors.accent : "#fff"}
          style={{ marginRight: 10 }}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <Text
          style={styles.toastText}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {message}
        </Text>
        <TouchableOpacity
          onPress={dismiss}
          style={styles.dismissBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Cerrar aviso"
        >
          <Ionicons name="close-outline" size={18} color="#fff" />
      </TouchableOpacity>
    </Animated.View>
  );
}

export function ToastContainer({ toasts, onHide }) {
  if (toasts.length === 0) return null;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {toasts.map((toast) => (
        <AnimatedToast key={toast.id} message={toast.message} type={toast.type} onPress={() => onHide(toast.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 60,
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  highContrastToast: {
    borderColor: highContrastColors.accent,
    borderWidth: 2,
  },
  toastText: {
    flex: 1,
    color: "#fff",
    fontSize: 15,
    fontWeight: "500",
  },
  dismissBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
});