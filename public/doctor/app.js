// Wiring only: JSON bindings + actions -> KeshavSoft binders.
import { bindEvents } from "dom-primitive-bindings";
import domBindings from "./dom-bindings.json" with { type: "json" };
import wsBindings from "./ws-bindings.json" with { type: "json" };
import { domActions, wsActions, render } from "./actions.js";
import { connectRealtime } from "../shared/socket.js";
import api from "../shared/api.js";

bindEvents("doctor-app", domBindings, domActions);

const conn = document.getElementById("conn");
connectRealtime({
    bindings: wsBindings,
    actions: wsActions,
    onStatus: (status) => {
        conn.textContent = status === "online" ? "live" : "reconnecting";
        conn.className = `conn ${status}`;
    }
});

// First paint over HTTP too, so the list shows even if WebSockets are blocked.
api.state().then((s) => render(s.appointments)).catch(() => {});
