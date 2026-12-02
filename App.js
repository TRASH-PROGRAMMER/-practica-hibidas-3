import { useEffect, useRef, useState } from "react";
import {
  SafeAreaView,
  StyleSheet,
  View,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";

import LoginScreen from "./src/screens/LoginScreen";
import InicioScreen from "./src/screens/InicioScreen";
import SolicitudesScreen from "./src/screens/SolicitudesScreen";
import PerfilScreen from "./src/screens/PerfilScreen";
import GestionScreen from "./src/screens/GestionScreen";
import PortalClienteScreen from "./src/screens/PortalClienteScreen";
import AnaliticaScreen from "./src/screens/AnaliticaScreen";
import NotificacionesPush from "./src/screens/NotificacionesPush";
import MenuInferior from "./src/components/MenuInferior";
import { GestionProvider, useGestion } from "./src/context/GestionContext";
import { ToastContainer, useToast } from "./src/hooks/useToast";
import {
  AccessibilityProvider,
  useAccessibilitySettings,
} from "./src/context/AccessibilityContext";
import { highContrastColors } from "./src/theme/accessibility";
import * as Network from "expo-network";
import {
  appObserver,
  publishAppEvent,
  publishNetworkState,
} from "./src/services/observers/AppObserver";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function AppContent({ isLoggedIn, usuario, pantallaActual, setPantallaActual, onLogin, onLogout }) {
  const { reiniciarEstado } = useGestion();
  const networkEventReceived = useRef(false);
  const { width } = useWindowDimensions();
  const { highContrast } = useAccessibilitySettings();

  useEffect(() => {
    const unsubscribe = appObserver.subscribe((event) => {
      if (__DEV__) {
        console.info("[AppObserver]", event.type, event);
      }
    });

    const networkSubscription = Network.addNetworkStateListener((state) => {
      networkEventReceived.current = true;
      publishNetworkState(state);
    });

    Network.getNetworkStateAsync()
      .then((state) => {
        if (!networkEventReceived.current) {
          publishNetworkState(state);
        }
      })
      .catch((error) => {
        publishAppEvent("network.monitor.error", {
          errorName: error?.name || "Error",
          message: error?.message || "No se pudo consultar la conectividad.",
        });
      });

    return () => {
      unsubscribe();
      networkSubscription.remove();
    };
  }, []);

  const handleLogin = (user) => {
    onLogin(user);
  };

  const handleLogout = () => {
    reiniciarEstado();
    onLogout();
  };

  const renderPantalla = () => {
    if (usuario?.rol === "Cliente") {
      if (pantallaActual === "perfil") {
        return <PerfilScreen usuario={usuario} onLogout={handleLogout} />;
      }
      if (pantallaActual === "notificaciones" || pantallaActual === "push") {
        return <NotificacionesPush setPantallaActual={setPantallaActual} />;
      }
      return <PortalClienteScreen usuario={usuario} />;
    }

    switch (pantallaActual) {
      case "solicitudes":
        return <SolicitudesScreen setPantallaActual={setPantallaActual} />;
      case "notificaciones":
      case "push":
        return <NotificacionesPush setPantallaActual={setPantallaActual} />;
      case "productos":
      case "facturas":
      case "clientes":
      case "deudas":
        return (
          <GestionScreen
            modulo={pantallaActual}
            setPantallaActual={setPantallaActual}
          />
        );
      case "ventas":
        return (
          <GestionScreen
            modulo="ventas"
            setPantallaActual={setPantallaActual}
          />
        );
      case "analitica":
        return <AnaliticaScreen />;
      case "perfil":
        return <PerfilScreen usuario={usuario} onLogout={handleLogout} />;
      case "inicio":
      default:
        return (
          <InicioScreen
            usuario={usuario}
            setPantallaActual={setPantallaActual}
            onLogout={handleLogout}
          />
        );
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        highContrast && { backgroundColor: highContrastColors.background },
      ]}
    >
      <StatusBar style={highContrast ? "light" : "dark"} />

      {!isLoggedIn ? (
        <LoginScreen onLogin={handleLogin} />
      ) : (
        <View
          style={[
            styles.container,
            highContrast && { backgroundColor: highContrastColors.background },
          ]}
        >
          <View style={[styles.appColumn, { width: Math.min(width, 960) }]}>
            <View style={styles.screenContainer}>{renderPantalla()}</View>
            <MenuInferior
              pantallaActual={pantallaActual}
              setPantallaActual={setPantallaActual}
              esCliente={usuario?.rol === "Cliente"}
            />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function ToastProvider({ children }) {
  const { toasts, hideToast } = useToast();
  return (
    <View style={styles.toastContainer}>
      {children}
      <ToastContainer toasts={toasts} onHide={hideToast} />
    </View>
  );
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [usuario, setUsuario] = useState(null);
  const [pantallaActual, setPantallaActual] = useState("inicio");

  const handleLogin = (user) => {
    setUsuario(user);
    setIsLoggedIn(true);
    setPantallaActual("inicio");
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUsuario(null);
    setPantallaActual("inicio");
  };

  return (
    <AccessibilityProvider>
      <GestionProvider>
        <ToastProvider>
          <AppContent
            isLoggedIn={isLoggedIn}
            usuario={usuario}
            pantallaActual={pantallaActual}
            setPantallaActual={setPantallaActual}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />
        </ToastProvider>
      </GestionProvider>
    </AccessibilityProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
    paddingTop: Platform.OS === "android" ? RNStatusBar.currentHeight : 0,
  },
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
    alignItems: "center",
  },
  appColumn: {
    flex: 1,
    alignSelf: "center",
  },
  screenContainer: {
    flex: 1,
  },
  toastContainer: {
    flex: 1,
  },
});