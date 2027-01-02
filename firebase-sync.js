// =============================================
// FIREBASE SYNC - login, shared data, activity log
// =============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
    getAuth, setPersistence, browserSessionPersistence,
    signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
    getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp,
    collection, addDoc, query, orderBy, limit, updateDoc, deleteDoc,
    getDocs, writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// ---------- FILL THESE 3 FROM YOUR OLD FILE ----------
const firebaseConfig = {
    apiKey: "AIzaSyCX0T-jaqiOx_PQf3nXNJjz7-gKRIyJC_0",
 authDomain: "phone-master-system.firebaseapp.com",
  projectId: "phone-master-system",
  storageBucket: "phone-master-system.firebasestorage.app",
  messagingSenderId: "708925411816",
  appId: "1:708925411816:web:2f76939711e4aa511f545d",
  measurementId: "G-1J7Y66RN46"
};

const EMAIL_DOMAIN = "phonemaster.com";
const SHARED_PASSWORD = "789789";
// -----------------------------------------------------

const ADMINS = ["jron", "russ", "jl", "reyna", "hannizel", "mon"];   // admins log in with their own password
const COLLECTION = "appData";

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

const siteNames = (typeof websites !== "undefined") ? websites : [];
const KEYS = ["masterList", "bankBoxOverrides_v1"]
    .concat(siteNames.map(site => site + "Members"));

let currentUser = null;
let ready = false;
let unsubscribers = [];
const lastKnown = {};

const ref = key => doc(db, COLLECTION, key);
const userName = () => (currentUser && currentUser.email || "").split("@")[0];
const isAdmin = () => ADMINS.includes(userName());

// =============================================
// 1. SHARED DATA
// =============================================

async function initialSync() {
    const snaps = await Promise.all(KEYS.map(key => getDoc(ref(key))));
    const uploads = [];

    snaps.forEach((snap, i) => {
        const key = KEYS[i];

        if (snap.exists()) {
            const value = snap.data().value;
            lastKnown[key] = value;
            localStorage.setItem(key, value);
        } else {
            const local = localStorage.getItem(key);
            if (local && local !== "[]" && local !== "{}") {
                lastKnown[key] = local;
                uploads.push(setDoc(ref(key), {
                    value: local,
                    updatedBy: userName(),
                    updatedAt: serverTimestamp()
                }));
            }
        }
    });

    await Promise.all(uploads);
}

let refreshTimer = null;

function applyRemote() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
        if (typeof reloadFromStorage === "function") reloadFromStorage();
        if (window.bankBoxes && window.bankBoxes.reload) window.bankBoxes.reload();
    }, 250);
}

function stopListeners() {
    unsubscribers.forEach(unsub => unsub());
    unsubscribers = [];
}

function startListeners() {
    stopListeners();

    KEYS.forEach(key => {
        const unsub = onSnapshot(ref(key), snap => {
            if (!snap.exists() || snap.metadata.hasPendingWrites) return;

            const data = snap.data();
            if (data.value === lastKnown[key]) return;
            lastKnown[key] = data.value;

            if (data.value === localStorage.getItem(key)) return;
            localStorage.setItem(key, data.value);
            applyRemote();

            if (data.updatedBy && data.updatedBy !== userName() &&
                typeof showToast === "function") {
                showToast("Updated by " + data.updatedBy);
            }
        }, error => console.error("Sync error (" + key + ")", error));

        unsubscribers.push(unsub);
    });

    startLogListener();
}

// =============================================
// 2. AUTOMATIC ACTIVITY LOG (writing)
// =============================================

function writeLog(entry) {
    if (!ready || !currentUser) return;

    addDoc(collection(db, "activityLog"), {
        user: userName(),
        action: String(entry.action || ""),
        website: String(entry.website || ""),
        target: String(entry.target || ""),
        details: String(entry.details || "").slice(0, 1000),
        at: serverTimestamp()
    }).catch(error => console.error("Log failed", error));
}

window.cloudLog = writeLog;
window.logActivity = function () {};   // old manual log lines are switched off

const REC_LABELS = {
    name: "Full Name", ExpatName: "Expat Name", date: "Date",
    AccountNumber: "Account Number", Website: "Website",
    Reason: "Reason / Remarks", Banksite: "Bank"
};

const ACC_LABELS = {
    StickerNo: "Sticker No", Banksite: "Bank", name: "Account Name",
    AccountNumber: "Account Number", PhoneNumber: "Phone", status: "Status"
};

const BULK_LIMIT = 5;

function parseJson(text, fallback) {
    try {
        const value = JSON.parse(text);
        return value === null || value === undefined ? fallback : value;
    } catch (error) {
        return fallback;
    }
}

function shorten(value, max) {
    const text = String(value ?? "");
    return text.length > max ? text.slice(0, max) + "..." : text;
}

function diffFields(before, after, labels) {
    const changes = [];

    Object.keys(labels).forEach(key => {
        const a = String((before && before[key]) ?? "").trim();
        const b = String((after && after[key]) ?? "").trim();
        if (a !== b) {
            changes.push(labels[key] + ': "' + shorten(a, 80) + '" → "' + shorten(b, 80) + '"');
        }
    });

    return changes.join("; ");
}

function logGroup(action, bulkAction, items, labelOf, siteOf, detailsOf) {
    if (items.length === 0) return;

    if (items.length > BULK_LIMIT) {
        const sites = [...new Set(items.map(siteOf))];
        writeLog({
            action: bulkAction,
            website: sites.length === 1 ? sites[0] : "",
            target: items.length + " items",
            details: items.slice(0, 10).map(labelOf).join(", ") +
                     (items.length > 10 ? " ..." : "")
        });
        return;
    }

    items.forEach(item => writeLog({
        action: action,
        website: siteOf(item),
        target: labelOf(item),
        details: detailsOf(item)
    }));
}

function recLabel(r) {
    return (r.name || "") + " (" + (r.AccountNumber || "") + ")";
}

function logRecordChanges(oldList, newList) {
    if (!Array.isArray(oldList) || !Array.isArray(newList)) return;

    const oldMap = new Map(oldList.map(r => [String(r.id), r]));
    const newMap = new Map(newList.map(r => [String(r.id), r]));

    const added   = newList.filter(r => !oldMap.has(String(r.id)));
    const removed = oldList.filter(r => !newMap.has(String(r.id)));

    newList.forEach(r => {
        const before = oldMap.get(String(r.id));
        if (!before) return;

        const changes = diffFields(before, r, REC_LABELS);
        if (changes) {
            writeLog({
                action: "EDIT RECORD",
                website: r.Website,
                target: recLabel(r),
                details: changes
            });
        }
    });

    const details = r => "Bank: " + (r.Banksite || "-") + "; Reason: " + (r.Reason || "-");

    logGroup("ADD RECORD", "BULK ADD RECORDS", added, recLabel, r => r.Website, details);
    logGroup("DELETE RECORD", "BULK DELETE RECORDS", removed, recLabel, r => r.Website, details);
}

function accLabel(rec) {
    return (rec.name || "") + " (" + (rec.Banksite || "") + " " + (rec.AccountNumber || "") + ")";
}

function accDetails(rec) {
    return [
        rec.StickerNo ? "Sticker No: " + rec.StickerNo : "",
        rec.PhoneNumber ? "Phone: " + rec.PhoneNumber : ""
    ].filter(Boolean).join("; ");
}

function buildSeededMap() {
    const map = {};
    if (typeof bankAccounts === "undefined") return map;

    Object.keys(bankAccounts).forEach(site => {
        ["DEPOSIT", "WITHDRAW"].forEach(type => {
            const seen = {};
            const list = (bankAccounts[site] && bankAccounts[site][type]) || [];

            list.forEach(r => {
                const base = [site, type, r.Banksite, r.AccountNumber, r.name].join("|");
                seen[base] = (seen[base] || 0) + 1;
                map[base + "#" + seen[base]] = { site, type, rec: r };
            });
        });
    });

    return map;
}

function logAccountChanges(oldState, newState) {
    const seeded = buildSeededMap();

    const oldAdded   = Array.isArray(oldState.added)   ? oldState.added   : [];
    const newAdded   = Array.isArray(newState.added)   ? newState.added   : [];
    const oldDeleted = Array.isArray(oldState.deleted) ? oldState.deleted : [];
    const newDeleted = Array.isArray(newState.deleted) ? newState.deleted : [];
    const oldEdits   = oldState.edits || {};
    const newEdits   = newState.edits || {};

    const oldAddedIds = new Set(oldAdded.map(a => a.id));
    const newAddedIds = new Set(newAdded.map(a => a.id));

    function lookup(id) {
        if (seeded[id]) return seeded[id];
        const entry = newAdded.find(a => a.id === id) || oldAdded.find(a => a.id === id);
        return entry ? { site: entry.site, type: entry.type, rec: entry.rec } : null;
    }

    const added = newAdded.filter(a => !oldAddedIds.has(a.id));

    const removed = oldAdded
        .filter(a => !newAddedIds.has(a.id))
        .concat(
            newDeleted
                .filter(id => !oldDeleted.includes(id) && seeded[id])
                .map(id => seeded[id])
        );

    ["DEPOSIT", "WITHDRAW"].forEach(type => {
        logGroup("ADD " + type, "BULK ADD " + type,
            added.filter(a => a.type === type),
            a => accLabel(a.rec), a => a.site, a => accDetails(a.rec));

        logGroup("DELETE " + type, "BULK DELETE " + type,
            removed.filter(a => a.type === type),
            a => accLabel(a.rec), a => a.site, a => accDetails(a.rec));
    });

    Object.keys(newEdits).forEach(id => {
        const found = lookup(id);
        if (!found || newDeleted.includes(id)) return;
        if (!newAddedIds.has(id) && !seeded[id]) return;

        const before = Object.assign({}, found.rec, oldEdits[id]);
        const after  = Object.assign({}, found.rec, newEdits[id]);

        const changes = diffFields(before, after, ACC_LABELS);
        if (!changes) return;

        const onlyStatus = Object.keys(ACC_LABELS)
            .filter(key => key !== "status")
            .every(key => String(before[key] ?? "").trim() === String(after[key] ?? "").trim());

        writeLog({
            action: (onlyStatus ? "STATUS " : "EDIT ") + found.type,
            website: found.site,
            target: accLabel(after),
            details: changes
        });
    });
}

function autoLog(key, previousText, newText) {
    if (key === "masterList") {
        logRecordChanges(parseJson(previousText, []), parseJson(newText, []));
    } else if (key === "bankBoxOverrides_v1") {
        logAccountChanges(parseJson(previousText, {}), parseJson(newText, {}));
    }
}

// called by script.js and bank-boxes.js whenever they save
window.cloudSave = function (key, value) {
    if (!ready || !currentUser || !KEYS.includes(key)) return;

    const previous = lastKnown[key];
    lastKnown[key] = value;

    setDoc(ref(key), {
        value: value,
        updatedBy: userName(),
        updatedAt: serverTimestamp()
    }).catch(error => {
        console.error("Cloud save failed", error);
        if (typeof showToast === "function") {
            showToast("Saved on this device only - cloud sync failed");
        }
    });

    try {
        autoLog(key, previous, value);
    } catch (error) {
        console.error("Activity log failed", error);
    }
};

// =============================================
// 3. ACTIVITY LOG PAGE (viewing, admin edit/delete)
// =============================================

let logEntries = [];

function formatTime(timestamp) {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function actionClass(action) {
    const a = String(action).toUpperCase();
    if (a.includes("DELETE")) return "log-delete";
    if (a.startsWith("ADD") || a.startsWith("BULK")) return "log-add";
    return "log-edit";
}

function renderLog() {
    const body = document.getElementById("logBody");
    if (!body) return;

    const admin = isAdmin();
    const actionHead = document.getElementById("logActionHead");
    if (actionHead) actionHead.style.display = admin ? "" : "none";
    const clearBtn = document.getElementById("logClearAll");
if (clearBtn) clearBtn.style.display = admin ? "" : "none";

    const userSelect = document.getElementById("logUser");
    if (userSelect) {
        const current = userSelect.value;
        const users = [...new Set(logEntries.map(e => e.user).filter(Boolean))].sort();

        userSelect.innerHTML = "";
        userSelect.add(new Option("All users", ""));
        users.forEach(name => userSelect.add(new Option(name, name)));
        userSelect.value = users.includes(current) ? current : "";
    }

    const userFilter = userSelect ? userSelect.value : "";
    const search = (document.getElementById("logSearch")?.value || "").toLowerCase().trim();

    const rows = logEntries.filter(e =>
        (!userFilter || e.user === userFilter) &&
        (!search || [e.user, e.action, e.website, e.target, e.details]
            .some(value => String(value || "").toLowerCase().includes(search)))
    );

    body.innerHTML = "";

    if (rows.length === 0) {
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = admin ? 7 : 6;
        cell.textContent = logEntries.length ? "No matching entries." : "No activity yet.";
        return;
    }

    rows.forEach(entry => {
        const row = body.insertRow();

        row.insertCell().textContent = formatTime(entry.at);
        row.insertCell().textContent = entry.user || "";

        const badge = document.createElement("span");
        badge.className = "log-badge " + actionClass(entry.action);
        badge.textContent = entry.action || "";
        row.insertCell().appendChild(badge);

        row.insertCell().textContent = entry.website || "";
        row.insertCell().textContent = entry.target || "";

        const details = row.insertCell();
        details.className = "log-details";
        details.textContent = entry.details || "";

        if (entry.editedBy) {
            const note = document.createElement("div");
            note.style.cssText = "font-size:11px;opacity:.7;margin-top:4px;";
            note.textContent = "edited by " + entry.editedBy;
            note.title = "Original: " + (entry.originalDetails || "");
            details.appendChild(note);
        }

        if (admin) {
            const actions = row.insertCell();
            actions.className = "bank-actions";

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "edit-btn";
            edit.textContent = "✏️ Edit";
            edit.addEventListener("click", () => editLogEntry(entry));

            const del = document.createElement("button");
            del.type = "button";
            del.className = "delete-btn";
            del.textContent = "🗑 Delete";
            del.addEventListener("click", () => deleteLogEntry(entry));

            actions.append(edit, del);
        }
    });
}

async function editLogEntry(entry) {
    if (!isAdmin()) return;

    const text = prompt("Edit details:", entry.details || "");
    if (text === null) return;

    const newText = text.trim().slice(0, 1000);
    if (newText === (entry.details || "")) return;

    try {
        await updateDoc(doc(db, "activityLog", entry.id), {
            details: newText,
            originalDetails: entry.originalDetails !== undefined
                ? entry.originalDetails
                : (entry.details || ""),
            editedBy: userName(),
            editedAt: serverTimestamp()
        });

        writeLog({
            action: "LOG EDIT",
            website: entry.website,
            target: entry.target,
            details: "Edited " + entry.user + "'s entry: \"" +
                     (entry.details || "") + "\" → \"" + newText + "\""
        });
    } catch (error) {
        console.error(error);
        alert("Could not edit the log entry. Only the admin can do this.");
    }
}

async function deleteLogEntry(entry) {
    if (!isAdmin()) return;
    if (!confirm("Delete this log entry? This cannot be undone.")) return;

    try {
        await deleteDoc(doc(db, "activityLog", entry.id));

        writeLog({
            action: "LOG DELETE",
            website: entry.website,
            target: entry.target,
            details: "Deleted entry by " + entry.user + ": " + entry.action + " | " +
                     (entry.details || "")
        });
    } catch (error) {
        console.error(error);
        alert("Could not delete the log entry. Only the admin can do this.");
    }
}

async function clearAllLog() {
    if (!isAdmin()) return;

    const typed = prompt(
        "This will permanently delete ALL activity log entries.\n\n" +
        "Type DELETE to confirm:"
    );
    if (typed === null) return;

    if (typed.trim() !== "DELETE") {
        alert("Cancelled. You must type DELETE exactly.");
        return;
    }

    try {
        // read every entry, not only the 300 shown on the page
        const snap = await getDocs(collection(db, "activityLog"));
        const docs = snap.docs;

        if (docs.length === 0) {
            alert("The log is already empty.");
            return;
        }

        // Firestore deletes in groups (a group holds at most 500)
        for (let i = 0; i < docs.length; i += 400) {
            const batch = writeBatch(db);
            docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
            await batch.commit();
        }

        // leave one entry so there is a record of who cleared the log
        writeLog({
            action: "LOG CLEAR",
            website: "",
            target: docs.length + " entries",
            details: "All log entries were cleared"
        });

        if (typeof showToast === "function") {
            showToast(docs.length + " log entries deleted");
        }
    } catch (error) {
        console.error(error);
        alert("Could not clear the log. Only the admin can do this.");
    }
}

function startLogListener() {
    const latest = query(collection(db, "activityLog"), orderBy("at", "desc"), limit(300));

    const unsub = onSnapshot(latest, snap => {
        logEntries = snap.docs.map(d => ({
            id: d.id,
            ...d.data({ serverTimestamps: "estimate" })
        }));
        renderLog();
    }, error => console.error("Log listener error", error));

    unsubscribers.push(unsub);
}

const logUserBox = document.getElementById("logUser");
const logSearchBox = document.getElementById("logSearch");
if (logUserBox) logUserBox.addEventListener("change", renderLog);
if (logSearchBox) logSearchBox.addEventListener("input", renderLog);
const logClearBtn = document.getElementById("logClearAll");
if (logClearBtn) logClearBtn.addEventListener("click", clearAllLog);

// =============================================
// 4. LOGIN / LOGOUT
// =============================================

window.cloud = {
    isAdminName(username) {
        return ADMINS.includes(String(username || "").trim().toLowerCase());
    },

    async login(username, password) {
        const name = String(username || "").trim().toLowerCase();
        if (!name) return { ok: false, message: "Enter your username." };

        const admin = ADMINS.includes(name);
        if (admin && !password) return { ok: false, message: "Enter the admin password." };

        try {
            await signInWithEmailAndPassword(
                auth,
                name + "@" + EMAIL_DOMAIN,
                admin ? password : SHARED_PASSWORD
            );
            return { ok: true };
        } catch (error) {
            console.error("Login error:", error.code, error);

            const wrong = [
                "auth/invalid-credential", "auth/wrong-password",
                "auth/user-not-found", "auth/invalid-email"
            ];

            let message = "Login failed (" + error.code + ")";
            if (wrong.includes(error.code)) {
                message = (admin ? "Invalid username or password!" : "Invalid username!") +
                          " (" + error.code + ")";
            } else if (error.code === "auth/network-request-failed") {
                message = "No internet connection.";
            }

            return { ok: false, message };
        }
    },

    async logout() {
        await signOut(auth);
    }
};

await setPersistence(auth, browserSessionPersistence);

onAuthStateChanged(auth, async user => {
    if (!user) {
        ready = false;
        currentUser = null;
        stopListeners();
        if (typeof showLogin === "function") showLogin();
        return;
    }

    currentUser = user;

    try {
        await initialSync();
    } catch (error) {
        console.error(error);
        const box = document.getElementById("loginError");
        if (box) box.textContent = "Could not load data. Check your internet connection.";
        await signOut(auth);
        return;
    }

    startListeners();
    ready = true;
    if (typeof enterApp === "function") enterApp();
});