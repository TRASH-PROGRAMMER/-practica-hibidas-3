import { Modal } from "react-native";
import { useAccessibilitySettings } from "../context/AccessibilityContext";

export default function AccessibleModal({
  animationType = "slide",
  ...props
}) {
  const { reduceMotion } = useAccessibilitySettings();

  return (
    <Modal
      {...props}
      animationType={reduceMotion ? "none" : animationType}
    />
  );
}
