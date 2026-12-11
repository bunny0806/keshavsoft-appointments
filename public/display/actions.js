// Behaviours for the display screen.
import { mount } from "../shared/dom.js";
import { unlockAudio, playChime, announce } from "../shared/sound.js";
import { currentSpec, queueSpec, doneSpec } from "./render.js";

const flash = () => {
    const box = document.getElementById("current");
    box.classList.remove("flash");
    void box.offsetWidth; // restart the CSS animation
    box.classList.add("flash");
};

const hideSoundGate = () => { document.getElementById("sound-gate").hidden = true; };

export const render = ({ appointments, current }) => {
    mount("current", currentSpec(current));
    mount("queue", queueSpec(appointments));
    mount("done", doneSpec(appointments));
};

export const domActions = {
    onClick: async (event) => {
        const action = event.target.closest("[data-action]")?.dataset.action;
        if (action === "enableSound") {
            await unlockAudio();
            playChime(); // confirms to staff that the speakers work
            hideSoundGate();
        }
        if (action === "muteSound") hideSoundGate();
    }
};

// Note: ws-primitive-bindings hands each action the WHOLE parsed message
// ({ type, payload }), not just its payload, hence the destructuring.
export const wsActions = {
    // Snapshot on connect / after every change. Also how a refreshed display
    // gets the current appointment back.
    onState: ({ payload }) => render(payload),

    // Only sent when the doctor presses Call / Recall / Call next.
    onCalled: ({ payload: { appointment } }) => {
        flash();
        playChime();
        announce(`Appointment number ${appointment.pk}, ${appointment.name}, please proceed to the doctor.`);
    }
};
