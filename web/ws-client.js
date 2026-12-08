(function (global) {
  class PitchGlassWsClient {
    constructor() {
      this.socket = null;
      this.endpoint = '';
      this.status = 'disconnected';
      this.shouldReconnect = false;
      this.reconnectTimer = null;
      this.reconnectDelay = 1000;
      this.statusListeners = new Set();
      this.messageListeners = new Set();
    }

    connect(host, port = 8765) {
      const cleanHost = String(host || '').trim().replace(/^https?:\/\//i, '').replace(/:\d+$/, '');
      if (!cleanHost) return;

      const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const endpoint = `${scheme}://${cleanHost}:${Number(port) || 8765}`;
      this.shouldReconnect = true;
      this.clearReconnect();

      if (this.socket && this.endpoint === endpoint
          && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) return;

      if (this.socket) {
        this.socket.onclose = null;
        this.socket.onerror = null;
        this.socket.onopen = null;
        this.socket.onmessage = null;
        try { this.socket.close(); } catch (_) {}
      }

      this.endpoint = endpoint;
      this.setStatus('connecting');
      let socket;
      try {
        socket = new WebSocket(endpoint);
      } catch (_) {
        this.setStatus('disconnected');
        this.scheduleReconnect();
        return;
      }
      this.socket = socket;

      socket.onopen = () => {
        if (this.socket !== socket) return;
        this.reconnectDelay = 1000;
        this.setStatus('connected');
      };

      socket.onmessage = (event) => {
        if (this.socket !== socket) return;
        try {
          const message = JSON.parse(event.data);
          this.messageListeners.forEach((listener) => listener(message));
        } catch (_) {
          // Ignore malformed server frames.
        }
      };

      socket.onerror = () => {
        if (this.socket === socket) this.setStatus('disconnected');
      };

      socket.onclose = () => {
        if (this.socket !== socket) return;
        this.socket = null;
        this.setStatus('disconnected');
        if (this.shouldReconnect) this.scheduleReconnect();
      };
    }

    send(payload) {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
      if (payload.type === 'stick' && this.socket.bufferedAmount >= 65536) return false;
      this.socket.send(JSON.stringify(payload));
      return true;
    }

    get connected() {
      return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
    }

    onStatus(listener) {
      this.statusListeners.add(listener);
      listener(this.status);
      return () => this.statusListeners.delete(listener);
    }

    onMessage(listener) {
      this.messageListeners.add(listener);
      return () => this.messageListeners.delete(listener);
    }

    setStatus(status) {
      this.status = status;
      this.statusListeners.forEach((listener) => listener(status));
    }

    scheduleReconnect() {
      if (this.reconnectTimer || !this.endpoint) return;
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        const [host, port] = this.endpoint.replace(/^wss?:\/\//, '').split(':');
        this.connect(host, Number(port) || 8765);
      }, this.reconnectDelay);
      this.reconnectDelay = Math.min(8000, this.reconnectDelay * 1.6);
    }

    clearReconnect() {
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    disconnect() {
      this.shouldReconnect = false;
      this.clearReconnect();
      if (this.socket) {
        this.socket.onclose = null;
        try { this.socket.close(); } catch (_) {}
        this.socket = null;
      }
      this.setStatus('disconnected');
    }
  }

  global.PitchGlassWsClient = new PitchGlassWsClient();
})(window);
