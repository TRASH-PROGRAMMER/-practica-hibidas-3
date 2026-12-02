import { createContext, useContext, useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

const initialSettings = {
  reduceMotion: false,
  highContrast: false,
  screenReaderEnabled: false,
};

const AccessibilityContext = createContext(initialSettings);

export function AccessibilityProvider({ children }) {
  const [settings, setSettings] = useState(initialSettings);

  useEffect(() => {
    let active = true;
    const updateSetting = (key, value) => {
      if (active) {
        setSettings((current) =>
          current[key] === value ? current : { ...current, [key]: value }
        );
      }
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => updateSetting("reduceMotion", enabled))
      .catch((error) =>
        console.warn("No se pudo consultar la preferencia de movimiento:", error)
      );
    AccessibilityInfo.isScreenReaderEnabled()
      .then((enabled) => updateSetting("screenReaderEnabled", enabled))
      .catch((error) =>
        console.warn("No se pudo consultar el lector de pantalla:", error)
      );

    const subscriptions = [
      AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) =>
        updateSetting("reduceMotion", enabled)
      ),
      AccessibilityInfo.addEventListener("screenReaderChanged", (enabled) =>
        updateSetting("screenReaderEnabled", enabled)
      ),
    ];

    if (Platform.OS === "android") {
      AccessibilityInfo.isHighTextContrastEnabled()
        .then((enabled) => updateSetting("highContrast", enabled))
        .catch((error) =>
          console.warn("No se pudo consultar el alto contraste:", error)
        );
      subscriptions.push(
        AccessibilityInfo.addEventListener(
          "highTextContrastChanged",
          (enabled) => updateSetting("highContrast", enabled)
        )
      );
    } else if (Platform.OS === "ios") {
      AccessibilityInfo.isDarkerSystemColorsEnabled()
        .then((enabled) => updateSetting("highContrast", enabled))
        .catch((error) =>
          console.warn("No se pudo consultar el contraste del sistema:", error)
        );
      subscriptions.push(
        AccessibilityInfo.addEventListener(
          "darkerSystemColorsChanged",
          (enabled) => updateSetting("highContrast", enabled)
        )
      );
    }

    return () => {
      active = false;
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, []);

  return (
    <AccessibilityContext.Provider value={settings}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibilitySettings() {
  return useContext(AccessibilityContext);
}
