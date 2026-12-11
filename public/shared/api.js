// Tiny fetch wrapper for the REST API. Throws an Error with the server's
// message (e.g. "mobile format invalid") so the UI can show it as is.
const request = async (method, url, body) => {
    const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
    return json;
};

export const api = {
    state: () => request("GET", "/api/state"),
    register: (data) => request("POST", "/api/appointments", data),
    edit: (no, data) => request("PUT", `/api/appointments/${no}`, data),
    remove: (no) => request("DELETE", `/api/appointments/${no}`),
    call: (no) => request("POST", `/api/appointments/${no}/call`),
    complete: (no) => request("POST", `/api/appointments/${no}/complete`),
    callNext: () => request("POST", "/api/appointments/call-next")
};

export default api;
