const SLOW_OPERATION_THRESHOLD_MS = 1000;

export class ObserverSubject {
  constructor() {
    this.listeners = new Set();
  }

  subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("El observador debe ser una función.");
    }

    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(event) {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        console.error("Error al notificar un observador:", error);
      }
    });
  }
}

export const appObserver = new ObserverSubject();

let lastNetworkState = null;

export function publishAppEvent(type, details = {}) {
  appObserver.notify({
    type,
    timestamp: new Date().toISOString(),
    ...details,
  });
}

export function publishNetworkState(state) {
  const nextState = {
    isConnected: state?.isConnected,
    isInternetReachable: state?.isInternetReachable,
    networkType: state?.type,
  };

  if (
    lastNetworkState &&
    lastNetworkState.isConnected === nextState.isConnected &&
    lastNetworkState.isInternetReachable === nextState.isInternetReachable &&
    lastNetworkState.networkType === nextState.networkType
  ) {
    return;
  }

  lastNetworkState = nextState;
  publishAppEvent("network.state.changed", nextState);
}

export function getNetworkState() {
  return lastNetworkState;
}

export function publishOperationEvent(operation, status, startedAt, details = {}) {
  const durationMs =
    startedAt === undefined ? undefined : Date.now() - startedAt;

  publishAppEvent(`operation.${status}`, {
    operation,
    ...(durationMs === undefined ? {} : { durationMs }),
    ...details,
  });

  if (durationMs >= SLOW_OPERATION_THRESHOLD_MS) {
    publishAppEvent("performance.slow-operation", {
      operation,
      durationMs,
    });
  }
}
