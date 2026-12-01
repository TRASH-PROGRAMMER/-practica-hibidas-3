import { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import Titulo from "../components/Titulo";
import { useToast } from "../hooks/useToast";
import { clientSecurityChain } from "../services/security/ClientSecurityChain";

const CORREO_USUARIO = "admin@negocio.local";
const CORREO_CLIENTE = "cliente@negocio.local";
const PASS_USUARIO = "123456";

const CLIENTES_REALES = {
  "cliente@negocio.local": "María González",
  "maria@email.com": "María González",
  "carlos@email.com": "Carlos Mendoza",
  "contacto@esquina.com": "Tienda La Esquina",
};

export default function LoginScreen({ onLogin }) {
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("Administrador");
  const [errors, setErrors] = useState({ correo: "", password: "" });
  const [touched, setTouched] = useState({ correo: false, password: false });
  const { error: showError, success: showSuccess } = useToast();

  const validateEmail = useCallback((value) => {
    if (!value.trim()) return "El correo es obligatorio";
    if (!value.includes("@")) return "Ingresa un correo válido (ej: usuario@dominio.com)";
    return "";
  }, []);

  const validatePassword = useCallback((value) => {
    if (!value) return "La contraseña es obligatoria";
    if (value.length < 4) return "La contraseña debe tener al menos 4 caracteres";
    return "";
  }, []);

  const handleCorreoChange = useCallback((text) => {
    setCorreo(text);
    if (touched.correo) {
      setErrors((prev) => ({ ...prev, correo: validateEmail(text) }));
    }
  }, [touched.correo, validateEmail]);

  const handlePasswordChange = useCallback((text) => {
    setPassword(text);
    if (touched.password) {
      setErrors((prev) => ({ ...prev, password: validatePassword(text) }));
    }
  }, [touched.password, validatePassword]);

  const handleCorreoBlur = useCallback(() => {
    setTouched((prev) => ({ ...prev, correo: true }));
    setErrors((prev) => ({ ...prev, correo: validateEmail(correo) }));
  }, [correo, validateEmail]);

  const handlePasswordBlur = useCallback(() => {
    setTouched((prev) => ({ ...prev, password: true }));
    setErrors((prev) => ({ ...prev, password: validatePassword(password) }));
  }, [password, validatePassword]);

  const IniciarSesion = useCallback(() => {
    const correoError = validateEmail(correo);
    const passwordError = validatePassword(password);
    setErrors({ correo: correoError, password: passwordError });
    setTouched({ correo: true, password: true });

    if (correoError || passwordError) {
      showError("Revisa los campos marcados en rojo");
      return;
    }

    const correoIngresado = correo.trim().toLowerCase();
    try {
      clientSecurityChain.handle({
        operation: "login",
        email: correoIngresado,
        password,
      });
    } catch (error) {
      showError(error.message);
      return;
    }

    const esAdministrador = correoIngresado === CORREO_USUARIO;
    const esCliente = correoIngresado === CORREO_CLIENTE || CLIENTES_REALES[correoIngresado];

    if ((esAdministrador || esCliente) && password === PASS_USUARIO) {
      showSuccess(esAdministrador ? "Bienvenido, Administrador" : `Bienvenido, ${CLIENTES_REALES[correoIngresado] || "Cliente"}`);
      if (onLogin) {
        onLogin({
          correo: correoIngresado,
          nombre: esAdministrador ? "Administrador" : (CLIENTES_REALES[correoIngresado] || "Cliente"),
          rol: esAdministrador ? "Administrador" : "Cliente",
          clienteId: esAdministrador ? null : (correoIngresado === CORREO_CLIENTE ? "maria@email.com" : correoIngresado),
        });
      }
    } else {
      showError("Credenciales incorrectas. Verifica tu correo y contraseña.");
      setErrors((prev) => ({ ...prev, password: "Correo o contraseña incorrectos" }));
    }
  }, [correo, password, onLogin, showError, showSuccess, validateEmail, validatePassword]);

  const llenarCredencialesPrueba = useCallback(() => {
    const testCorreo = rol === "Administrador" ? CORREO_USUARIO : CORREO_CLIENTE;
    setCorreo(testCorreo);
    setPassword(PASS_USUARIO);
    setErrors({ correo: "", password: "" });
    setTouched({ correo: false, password: false });
  }, [rol]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Titulo texto="Iniciar Sesión" subtitulo="Gestiona ventas, clientes y cobros" />

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Tipo de usuario</Text>
            <View style={styles.rolePicker}>
              {["Administrador", "Cliente"].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[styles.roleOption, rol === option && styles.roleOptionActive]}
                  onPress={() => setRol(option)}
                >
                  <Text style={[styles.roleText, rol === option && styles.roleTextActive]}>{option}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Correo del usuario</Text>
            <TextInput
              style={[styles.input, errors.correo && touched.correo && styles.inputError]}
              placeholder="admin@negocio.local"
              value={correo}
              onChangeText={handleCorreoChange}
              onBlur={handleCorreoBlur}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />
            {errors.correo && touched.correo && <Text style={styles.errorText}>⚠ {errors.correo}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Clave de acceso</Text>
            <TextInput
              style={[styles.input, errors.password && touched.password && styles.inputError]}
              placeholder="******"
              value={password}
              onChangeText={handlePasswordChange}
              onBlur={handlePasswordBlur}
              secureTextEntry
              textContentType="password"
            />
            {errors.password && touched.password && <Text style={styles.errorText}>⚠ {errors.password}</Text>}
          </View>

          <TouchableOpacity style={styles.botonLogin} onPress={IniciarSesion} activeOpacity={0.8}>
            <Text style={styles.textoBotonLogin}>Iniciar Sesión</Text>
          </TouchableOpacity>

          <View style={styles.infoBox}>
            <Text style={styles.infoTitulo}>Acceso de demostración</Text>
            <Text style={styles.infoTexto}>Administrador: {CORREO_USUARIO}</Text>
            <Text style={styles.infoTexto}>Cliente: {CORREO_CLIENTE}</Text>
            <Text style={styles.infoTexto}>Clave: {PASS_USUARIO}</Text>
            <TouchableOpacity onPress={llenarCredencialesPrueba} style={styles.botonAutoFill}>
              <Text style={styles.textoAutoFill}>⚡ Autocompletar datos</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f1f5f9" },
  scrollContainer: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "600", color: "#334155", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: "#f8fafc",
    color: "#1e293b",
  },
  inputError: { borderColor: "#c23a3a", backgroundColor: "#fef2f2" },
  errorText: { color: "#c23a3a", fontSize: 12, marginTop: 4, fontWeight: "500" },
  rolePicker: { flexDirection: "row", backgroundColor: "#f8fafc", borderRadius: 8, padding: 3 },
  roleOption: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 6 },
  roleOptionActive: { backgroundColor: "#dceee6" },
  roleText: { color: "#64748b", fontSize: 13, fontWeight: "600" },
  roleTextActive: { color: "#1f6f5b" },
  botonLogin: { backgroundColor: "#4338ca", borderRadius: 8, paddingVertical: 14, alignItems: "center", marginTop: 8, marginBottom: 16 },
  textoBotonLogin: { color: "#ffffff", fontSize: 16, fontWeight: "bold" },
  infoBox: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 8, padding: 12, alignItems: "center" },
  infoTitulo: { fontSize: 13, fontWeight: "700", color: "#475569", marginBottom: 4 },
  infoTexto: { fontSize: 12, color: "#64748b" },
  botonAutoFill: { marginTop: 8, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 6, backgroundColor: "#e0e7ff" },
  textoAutoFill: { fontSize: 12, color: "#4338ca", fontWeight: "600" },
});