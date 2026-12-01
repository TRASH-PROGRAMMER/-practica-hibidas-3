class SecurityHandler {
  constructor() {
    this.next = null;
  }

  setNext(handler) {
    this.next = handler;
    return handler;
  }

  handle(context) {
    this.validate(context);
    return this.next ? this.next.handle(context) : context;
  }

  validate() {}
}

class InputValidationHandler extends SecurityHandler {
  validate(context) {
    if (context.operation === "login") {
      const email = String(context.email || "").trim();
      const password = context.password;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Ingresa un correo válido.");
      }
      if (typeof password !== "string" || password.length < 4) {
        throw new Error("La contraseña no tiene un formato válido.");
      }
    }

    if (context.operation === "saveProduct") {
      const product = context.product;
      if (
        !product ||
        typeof product.idempotencyKey !== "string" ||
        !product.idempotencyKey.trim() ||
        product.idempotencyKey.length > 128 ||
        !String(product.code || "").trim() ||
        String(product.name || "").trim().length < 3 ||
        !String(product.category || "").trim() ||
        !Number.isFinite(Number(product.price)) ||
        Number(product.price) <= 0 ||
        !Number.isInteger(Number(product.stock)) ||
        Number(product.stock) < 0
      ) {
        throw new Error("Los datos del producto no superan la validación de seguridad.");
      }
    }
  }
}

class DevicePermissionHandler extends SecurityHandler {
  validate(context) {
    if (context.permission && context.permissionGranted !== true) {
      throw new Error(`Se requiere permiso del dispositivo para ${context.permission}.`);
    }
  }
}

class SecureTransportHandler extends SecurityHandler {
  validate(context) {
    if (!context.url) return;

    let url;
    try {
      url = new URL(context.url);
    } catch {
      throw new Error("La dirección del servicio no es válida.");
    }

    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error("Las solicitudes externas deben usar HTTPS sin credenciales en la URL.");
    }
  }
}

const inputValidationHandler = new InputValidationHandler();
inputValidationHandler
  .setNext(new DevicePermissionHandler())
  .setNext(new SecureTransportHandler());

export const clientSecurityChain = {
  handle(context) {
    return inputValidationHandler.handle(context);
  },
};
