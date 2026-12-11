// Behaviours for the doctor / registration page.
//   domActions -> wired by dom-primitive-bindings (one listener on #doctor-app)
//   wsActions  -> wired by ws-primitive-bindings (server push messages)
import api from "../shared/api.js";
import { mount } from "../shared/dom.js";
import { tableSpec, statsSpec } from "./render.js";

const ui = {
    form: () => document.getElementById("register-form"),
    message: () => document.getElementById("form-message"),
    title: () => document.getElementById("form-title"),
    submit: () => document.getElementById("submit-btn"),
    cancel: () => document.getElementById("cancel-btn"),
    // Not form.name: on a <form>, .name is the form's own name attribute,
    // which hides the input called "name".
    nameInput: () => document.getElementById("name"),
    mobileInput: () => document.getElementById("mobile")
};

let appointments = [];
let editingNo = null; // appointment number being edited, or null when registering

const showMessage = (text, kind = "ok") => {
    ui.message().textContent = text;
    ui.message().className = `message ${kind}`;
};

const setEditMode = (appointment) => {
    editingNo = appointment ? appointment.pk : null;
    showMessage("");
    ui.nameInput().value = appointment ? appointment.name : "";
    ui.mobileInput().value = appointment ? appointment.mobile : "";
    ui.title().textContent = appointment ? `Edit appointment ${appointment.pk}` : "Register patient";
    ui.submit().textContent = appointment ? "Save changes" : "Register";
    ui.cancel().hidden = !appointment;
    ui.nameInput().focus();
};

export const render = (list) => {
    appointments = list;
    mount("appointments", tableSpec(appointments));
    mount("stats", statsSpec(appointments));
};

// Wrap an API call: show the server's error message instead of failing silently.
const attempt = async (fn, okText) => {
    try {
        const result = await fn();
        if (okText) showMessage(typeof okText === "function" ? okText(result) : okText);
        return result;
    } catch (err) {
        showMessage(err.message, "error");
        return null;
    }
};

// Button name (data-action) -> what it does. data-no carries the appointment number.
const buttonHandlers = {
    call: (no) => attempt(() => api.call(no), (r) => `Called appointment ${r.appointment.pk}`),
    complete: (no) => attempt(() => api.complete(no), `Appointment ${no} completed`),
    callNext: () => attempt(() => api.callNext(), (r) => `Called appointment ${r.appointment.pk}`),
    edit: (no) => setEditMode(appointments.find((a) => a.pk === Number(no))),
    cancelEdit: () => setEditMode(null),
    remove: (no) => {
        if (!confirm(`Delete appointment ${no}?`)) return;
        if (editingNo === Number(no)) setEditMode(null);
        return attempt(() => api.remove(no), `Appointment ${no} deleted`);
    }
};

export const domActions = {
    onSubmit: async (event) => {
        if (event.target.id !== "register-form") return;
        event.preventDefault();
        const data = { name: ui.nameInput().value, mobile: ui.mobileInput().value };

        const wasEditing = editingNo;
        const saved = wasEditing
            ? await attempt(() => api.edit(wasEditing, data))
            : await attempt(() => api.register(data));

        if (saved) {
            setEditMode(null); // back to an empty "Register patient" form
            showMessage(wasEditing ? `Appointment ${saved.pk} updated` : `Registered. Appointment number ${saved.pk}`);
        }
    },

    onClick: (event) => {
        const button = event.target.closest("[data-action]");
        if (!button || button.disabled) return;
        const handler = buttonHandlers[button.dataset.action];
        if (handler) handler(button.dataset.no);
    }
};

// Note: ws-primitive-bindings hands each action the WHOLE parsed message
// ({ type, payload }), not just its payload, hence the destructuring.
export const wsActions = {
    // Full snapshot: sent on connect and after every change (from any desk).
    onState: ({ payload }) => render(payload.appointments)
};
