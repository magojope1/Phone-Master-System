// =============================================
// FIREBASE SYNC - shared login + shared data
// =============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
    getAuth, setPersistence, browserSessionPersistence,
    signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
    getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// ---------- PASTE YOUR FIREBASE CONFIG HERE ----------
const firebaseConfig = {
    apiKey: "AIzaSyCX0T-jaqiOx_PQf3nXNJjz7-gKRIyJC_0",
    authDomain: "phone-master-system.firebaseapp.com",
    projectId: "phone-master-system",
    storageBucket: "phone-master-system.firebasestorage.app",
    messagingSenderId: "708925411816",
    appId: "1:708925411816:web:2f76939711e4aa511f545d"
};
// -----------------------------------------------------

const EMAIL_DOMAIN = "phonemaster.com";
const COLLECTION = "appData";

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// Every saved list in the site is mirrored to one Firestore document
const siteNames = (typeof websites !== "undefined") ? websites : [];
const KEYS = ["masterList", "bankBoxOverrides_v1"]
    .concat(siteNames.map(site => site + "Members"));

let currentUser = null;
let ready = false;
let unsubscribers = [];
const lastKnown = {};   // key -> last value we know is in the cloud

const ref = key => doc(db, COLLECTION, key);
const userName = () => (currentUser && currentUser.email || "").split("@")[0];

// ---------- first load: cloud data wins, otherwise upload this browser's data ----------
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

// ---------- live updates from other people ----------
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
}

// ---------- called by script.js and bank-boxes.js whenever they save ----------
window.cloudSave = function (key, value) {
    if (!ready || !currentUser || !KEYS.includes(key)) return;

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
};

// ---------- login / logout ----------
window.cloud = {
    async login(username, password) {
        const name = String(username || "").trim().toLowerCase();

        if (!name || !password) {
            return { ok: false, message: "Enter your username and password." };
        }

        try {
            await signInWithEmailAndPassword(auth, name + "@" + EMAIL_DOMAIN, password);
            return { ok: true };
        } catch (error) {
            const wrong = [
                "auth/invalid-credential", "auth/wrong-password",
                "auth/user-not-found", "auth/invalid-email"
            ];

            let message = "Login failed (" + error.code + ")";
            if (wrong.includes(error.code)) message = "Invalid username or password!";
            else if (error.code === "auth/too-many-requests") message = "Too many attempts. Try again later.";
            else if (error.code === "auth/network-request-failed") message = "No internet connection.";

            return { ok: false, message };
        }
    },

    async logout() {
        await signOut(auth);
    }
};

// Closing the tab logs out (same as before).
// For "stay logged in", change browserSessionPersistence to browserLocalPersistence.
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