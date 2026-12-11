// Pure "data -> JSON spec" functions. No DOM calls here; json-to-tag (via
// mount) turns the returned specs into elements.
import { el, badge, formatTime } from "../shared/dom.js";

const actionButton = (label, action, no, extra = {}) =>
    el("button", label, extra.classList, {
        type: "button",
        "data-action": action,
        "data-no": no,
        ...(extra.disabled ? { disabled: true } : {})
    });

const rowActions = (a) => {
    const buttons = [];
    if (a.status === "Waiting") buttons.push(actionButton("Call", "call", a.pk, { classList: ["primary"] }));
    if (a.status === "Called") {
        buttons.push(actionButton("Recall", "call", a.pk));
        buttons.push(actionButton("Complete", "complete", a.pk, { classList: ["primary"] }));
    }
    buttons.push(actionButton("Edit", "edit", a.pk));
    buttons.push(actionButton("Delete", "remove", a.pk, { classList: ["danger"], disabled: a.status === "Called" }));
    return buttons;
};

const row = (a) =>
    el("tr", null, a.status === "Called" ? ["is-called"] : null, { "data-no": a.pk }, [
        el("td", a.pk, ["no"]),
        el("td", a.name),
        el("td", a.mobile),
        el("td", null, null, null, [badge(a.status)]),
        el("td", formatTime(a.createdAt)),
        el("td", null, ["actions"], null, rowActions(a))
    ]);

export const tableSpec = (appointments) => {
    if (appointments.length === 0) {
        return el("div", "No appointments yet. Register the first patient on the left.", ["empty"]);
    }
    return el("table", null, null, null, [
        el("thead", null, null, null, [
            el("tr", null, null, null,
                ["No.", "Patient", "Mobile", "Status", "Registered", "Actions"].map((h) => el("th", h)))
        ]),
        el("tbody", null, null, null, appointments.map(row))
    ]);
};

export const statsSpec = (appointments) => {
    const count = (s) => appointments.filter((a) => a.status === s).length;
    return ["Waiting", "Called", "Completed"].map((s) =>
        el("div", null, ["stat"], null, [el("strong", count(s)), el("span", s)])
    );
};
