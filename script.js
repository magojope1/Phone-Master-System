// =============================================
// PHONE MASTER SYSTEM - CLEANED SCRIPT
// Replaces your old script.js completely.
// =============================================

const $ = id => document.getElementById(id);

// =============================================
// 1. LOGIN (handled by Firebase - see firebase-sync.js)
// =============================================

const loginForm = $("loginForm");
const loginPage = $("loginPage");
const appContainer = document.querySelector(".app-container");
const loginError = $("loginError");

function showLogin() {
    if (loginPage) loginPage.style.display = "flex";
    if (appContainer) appContainer.style.display = "none";
}

function showApp() {
    if (loginPage) loginPage.style.display = "none";
    if (appContainer) appContainer.style.display = "block";
}

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!window.cloud) {
            if (loginError) loginError.textContent = "Still connecting... please try again in a moment.";
            return;
        }

        const username = ($("loginUsername")?.value || "").trim();
        const password = $("loginPassword")?.value || "";

        if (loginError) loginError.textContent = "Signing in...";

        const result = await window.cloud.login(username, password);
        if (!result.ok && loginError) loginError.textContent = result.message;
    });
}

// Show the password box only for admin usernames
const loginUserInput = $("loginUsername");
const loginPassInput = $("loginPassword");

function syncPasswordBox() {
    if (!loginPassInput) return;
    const needsPassword = !!(window.cloud && window.cloud.isAdminName(loginUserInput.value));
    loginPassInput.style.display = needsPassword ? "" : "none";
    if (!needsPassword) loginPassInput.value = "";
}

if (loginUserInput) loginUserInput.addEventListener("input", syncPasswordBox);



// Called by firebase-sync.js after login and after the data is loaded
function enterApp() {
    if (loginError) loginError.textContent = "";
    showApp();
    showPage("home");

    try {
        reloadFromStorage();
    } catch (error) {
        console.error("reloadFromStorage failed:", error);
    }
}

async function logout() {
    if (!confirm("Are you sure you want to logout?")) return;

    if (window.cloud) await window.cloud.logout();

    showLogin();
    if (loginForm) loginForm.reset();
    if (loginError) loginError.textContent = "";
}

function checkLogin() {
    // Firebase restores the session and calls enterApp() itself
    if (appContainer && appContainer.style.display === "block") return;
    showLogin();
}

// =============================================
// 2. HELPERS (storage, ids, messages)
// =============================================

function loadList(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error("Unable to load " + key, error);
        return [];
    }
}
function saveList(key, list) {
    try {
        const json = JSON.stringify(list);
        localStorage.setItem(key, json);
        if (window.cloudSave) window.cloudSave(key, json);
        return true;
    } catch (error) {
        console.error(error);
        alert("Unable to save. Check your browser storage.");
        return false;
    }
}


function makeId() {
    return (window.crypto && typeof window.crypto.randomUUID === "function")
        ? window.crypto.randomUUID()
        : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

// Small message at the bottom of the screen (replaces alert popups)
function showToast(message) {
    let toast = $("toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "toast";
        toast.setAttribute("role", "status");
        Object.assign(toast.style, {
            position: "fixed",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "#087a32",
            color: "#fff",
            padding: "12px 22px",
            borderRadius: "8px",
            fontWeight: "bold",
            zIndex: "9999",
            opacity: "0",
            transition: "opacity .3s",
            pointerEvents: "none"
        });
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.opacity = "0"; }, 2200);
}

// ---------- ACTIVITY LOG HELPERS ----------
const FIELD_LABELS = {
    name: "Full Name",
    ExpatName: "Expat Name",
    date: "Date",
    AccountNumber: "Account Number",
    Website: "Website",
    Reason: "Reason / Remarks",
    Banksite: "Bank"
};

function describeChanges(before, after) {
    const changes = [];

    Object.keys(FIELD_LABELS).forEach(key => {
        const oldValue = String((before && before[key]) ?? "").trim();
        const newValue = String((after && after[key]) ?? "").trim();

        if (oldValue !== newValue) {
            changes.push(FIELD_LABELS[key] + ': "' + oldValue + '" → "' + newValue + '"');
        }
    });

    return changes.join("; ");
}

function recordLabel(record) {
    return (record.name || "") + " (" + (record.AccountNumber || "") + ")";
}


// =============================================
// ACTIVITY LOG HELPER
// =============================================

function logActivity(action, website, target, details) {
    if (typeof window.cloudLog !== "function") {
        console.error("Activity Log is not connected to Firebase.");
        return;
    }

    window.cloudLog({
        action: action,
        website: website || "",
        target: target || "",
        details: details || ""
    });
}


// =============================================
// 3. DATA
// =============================================

const websites = [
    "MPOSPORT", "QQDEWA", "QQSLOT", "MPO222", "UFO", "MPO777",
    "BRANI777", "MPOFUN", "INDOSLOT", "QQ998", "MPO888", "88PULSA",
    "NEKATWIN", "MACANTOGEL", "SEPUHPLAY", "PERKISWIN", "MPOFAFA",
    "MASTERPOKER", "99DEWA", "UGRAJA" 
];

let currentWebsite = "";
let editingMemberId = null;

// Main records (Website List page)
let records = loadList("masterList");


 // =============================================
 // PRELOADED MEMBER RECORDS - FIXED
 // =============================================

const initialMemberRecords = {

  
MPOSPORT: [
        
],
    QQDEWA: [
         
        // Add QQDEWA records here
    ],

    QQSLOT: [
        // Add QQSLOT records here
    ],

    MPO222: [],
    UFO: [],
    MPO777: [],
    BRANI777: [],
    MPOFUN: [],
    INDOSLOT: [],
    QQ998: [],
    MPO888: [],
    "88PULSA": [],
    NEKATWIN: [],
    MACANTOGEL: [],
    SEPUHPLAY: [],
    PERKISWIN: [],
    MPOFAFA: [],
    MASTERPOKER: [],
    "99DEWA": [],
    "UGRAJA": []
};


// =============================================
// LOAD AND MERGE CODE RECORDS WITH SAVED RECORDS
// =============================================

const memberLists = {};

websites.forEach(site => {

    const storageKey = site + "Members";
    const markerKey = site + "Members_codeSeed_v2";
    let list = [];

    // Load existing records
    if (localStorage.getItem(storageKey) !== null) {

        list = loadList(storageKey);

    } else if (
        site === "MPOSPORT" &&
        localStorage.getItem("mposportMembers") !== null
    ) {

        list = loadList("mposportMembers");

    }

    // Remember which code records were already imported
    let importedIds = [];

    try {
        importedIds = JSON.parse(
            localStorage.getItem(markerKey) || "[]"
        );
    } catch (error) {
        importedIds = [];
    }

    if (!Array.isArray(importedIds)) {
        importedIds = [];
    }

    // Import new records from JavaScript
    const codeRecords = initialMemberRecords[site] || [];

    codeRecords.forEach((member, index) => {

       const seedId = "code-" + site + "-" + member.Banksite + "-" + member.AccountNumber;

        if (importedIds.includes(seedId)) {
    const saved = list.find(item => item.id === seedId);
    if (saved && member.StickerNo && !saved.StickerNo) {
        saved.StickerNo = member.StickerNo;
    }
    return;
}

        // Avoid importing an existing identical record
        const alreadyExists = list.some(existing =>
            existing.StickerNo === member.StickerNo &&
            existing.name === member.name &&
            existing.AccountNumber === member.AccountNumber &&
            existing.Banksite === member.Banksite &&
            existing.PhoneNumber === member.PhoneNumber
        );

        if (!alreadyExists) {

            list.push({
                ...member,
                id: seedId,
                Website: site
            });

        }

        importedIds.push(seedId);

    });

    // Save merged records
    if (saveList(storageKey, list)) {

        localStorage.setItem(
            markerKey,
            JSON.stringify(importedIds)
        );

    }

    memberLists[site] = list;

});


// =============================================
// STORAGE FUNCTIONS
// =============================================

function saveData() {
    return saveList("masterList", records);
}

function saveWebsiteMembers(site) {
    return saveList(site + "Members", memberLists[site]);
}

function getCurrentWebsiteMembers() {
    return memberLists[currentWebsite] || [];
}

// Re-read everything from this browser's storage (used after the cloud sync)
function reloadFromStorage() {
    records = loadList("masterList");

    websites.forEach(site => {
        memberLists[site] = loadList(site + "Members");
    });

    displayRecords();
    displayWebsiteRecords();
    updateDashboard();
}

// =============================================
// 4. PAGE NAVIGATION
// =============================================

function showPage(pageId) {
    document.querySelectorAll(".page-view").forEach(page => {
        page.classList.remove("active");
    });

    const target = $(pageId);
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle("active", button.dataset.page === pageId);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", function () {
        if (this.dataset.page) showPage(this.dataset.page);
    });
});

function backToDashboard() {
    showPage("dashboard");
}


// =============================================
// 5. DASHBOARD COUNTS
// =============================================

function updateDashboard() {
    const totalElement = $("total");

    const totalMembers = websites.reduce(
        (sum, site) => sum + memberLists[site].length, 0
    );

    if (totalElement) totalElement.textContent = totalMembers;

    websites.forEach(site => {
        const element = $(site);
        if (element) element.textContent = memberLists[site].length;
    });
}


// =============================================
// 6. MAIN RECORDS (Website List page)
// =============================================

const recordForm = $("recordForm");
const recordTable = $("recordTable");
const searchInput = $("search");

function makeActionButtons(onEdit, onDelete) {
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-btn";
    editButton.textContent = "✏️ Edit";
    editButton.addEventListener("click", onEdit);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.textContent = "🗑 Delete";
    deleteButton.addEventListener("click", onDelete);

    return [editButton, deleteButton];
}

function displayRecords() {
    if (!recordTable) return;

    recordTable.innerHTML = "";

    const searchValue = (searchInput?.value || "").toLowerCase().trim();

    const filtered = records.filter(record =>
        [
            record.name,
            record.AccountNumber,
            record.Website,
            record.Reason,
            record.ExpatName,
            record.date,
            record.Banksite
        ].some(value =>
            (value || "").toString().toLowerCase().includes(searchValue)
        )
    );

    if (filtered.length === 0) {
        recordTable.innerHTML =
            '<tr><td colspan="8">No records found.</td></tr>';
        updateDashboard();
        return;
    }

    filtered.forEach((record, index) => {
        const row = recordTable.insertRow();

        [
            index + 1,
            record.date || "",
            record.AccountNumber || "",
            record.name || "",
            record.Website || "",
            record.Reason || "",
            record.ExpatName || "",
            record.Banksite || ""
        ].forEach(value => {
            row.insertCell().textContent = value;
        });

        row.insertCell().append(
            ...makeActionButtons(
                () => editRecord(record.id),
                () => deleteRecord(record.id)
            )
        );
    });

    updateDashboard();
}

function resetRecordForm() {
    if (recordForm) recordForm.reset();
    if ($("editId")) $("editId").value = "";
    if ($("saveButton")) $("saveButton").textContent = "+ Add Record";
}

if (recordForm) {
    recordForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const editId = $("editId")?.value || "";

        const record = {
            id: editId || makeId(),
            name: ($("name")?.value || "").trim(),
            date: $("recordDate")?.value || "",
            AccountNumber: ($("accountNumber")?.value || "").trim(),
            Website: $("Website")?.value || "",
            Reason: ($("reason")?.value || "").trim(),
            ExpatName: ($("expatName")?.value || "").trim(),
            Banksite: ($("Banksite")?.value || "").trim()
        };

        if (
            !record.name ||
            !record.date ||
            !record.AccountNumber ||
            !record.Website ||
            
            !record.Banksite
        ) {
            alert("Please complete all required fields.");
            return;
        }

        const backup = records.slice();

        if (editId) {
            const index = records.findIndex(
                item => String(item.id) === String(editId)
            );

            if (index !== -1) {
                records[index] = record;
            } else {
                records.push(record);
            }
        } else {
            records.push(record);
        }

        if (!saveData()) {
            records = backup;
            return;
        }

        logActivity(
    editId ? "EDIT RECORD" : "ADD RECORD",
    record.Website,
    record.name + " (" + record.AccountNumber + ")",
    (editId ? "Updated" : "Added") +
    " record. Bank: " + record.Banksite +
    ". Reason: " + record.Reason
);

        resetRecordForm();
        displayRecords();
        displayWebsiteRecords();
        showToast(editId ? "Record updated" : "Record added");
    });
}

function editRecord(id) {
    const record = records.find(item => String(item.id) === String(id));

    if (!record) {
        alert("Record not found.");
        return;
    }

    const fieldValues = {
        editId: record.id,
        name: record.name || "",
        recordDate: record.date || "",
        accountNumber: record.AccountNumber || "",
        Website: record.Website || "",
        reason: record.Reason || "",
        expatName: record.ExpatName || "",
        Banksite: record.Banksite || ""
    };

    Object.entries(fieldValues).forEach(([idName, value]) => {
        const element = $(idName);
        if (element) element.value = value;
    });

    if ($("saveButton")) $("saveButton").textContent = "Update Record";

    showPage("websiteList");
}

function deleteRecord(id) {
    if (!confirm("Are you sure you want to delete this record?")) return;
    
    const removed = records.find(record => String(record.id) === String(id));
    const original = records;
    records = records.filter(record => String(record.id) !== String(id));

    if (records.length === original.length) {
        alert("Record not found.");
        return;
    }

    if (!saveData()) {
        records = original;
        return;
    }

    const deletedRecord = original.find(
    record => String(record.id) === String(id)
);

if (deletedRecord) {
    logActivity(
        "DELETE RECORD",
        deletedRecord.Website,
        deletedRecord.name + " (" + deletedRecord.AccountNumber + ")",
        "Record deleted."
    );
}

    displayRecords();
    displayWebsiteRecords();
    showToast("Record deleted");
}

if (searchInput) searchInput.addEventListener("input", displayRecords);


// =============================================
// 7. WEBSITE PAGE (members of one website)
// =============================================

const websiteMemberForm = $("websiteMemberForm");

function resetMemberForm() {
    editingMemberId = null;

    if (websiteMemberForm) {
        websiteMemberForm.reset();
        const submit = websiteMemberForm.querySelector('button[type="submit"]');
        if (submit) submit.textContent = "+ Add Member";
    }
}

function openWebsite(website) {
    const site = (website || "").toUpperCase().trim();

    if (!websites.includes(site)) {
        alert("Unknown website: " + website);
        return;
    }

    currentWebsite = site;
    resetMemberForm();
    showPage("websiteDetails");

    if ($("selectedWebsite")) $("selectedWebsite").textContent = site;
    if ($("websiteTableTitle")) $("websiteTableTitle").textContent = site + " Records";
    if ($("websiteSearch")) $("websiteSearch").value = "";

    displayWebsiteRecords();
}


function displayWebsiteRecords() {
    const table = $("websiteRecordTable");
    if (!table) return;

    const siteRecords = getCurrentWebsiteMembers();
    const search = ($("websiteSearch")?.value || "").toLowerCase().trim();

    const filtered = siteRecords.filter(record =>
        [
            record.stickerNo,
            record.name,
            record.AccountNumber,
            record.Banksite,
            record.PhoneNumber
        ].some(value =>
            (value || "").toString().toLowerCase().includes(search)
        )
    );

    if ($("websiteTotal")) $("websiteTotal").textContent = siteRecords.length;

    table.innerHTML = "";

    if (filtered.length === 0) {
        table.innerHTML =
            '<tr><td colspan="6">No member records found.</td></tr>';
        return;
    }

    filtered.forEach(record => {
        const row = table.insertRow();

        [
            record.StickerNo || "",
            record.Banksite || "",
            record.name || "",
            record.AccountNumber || "",
            record.PhoneNumber || ""
        ].forEach(value => {
            row.insertCell().textContent = value;
        });

        row.insertCell().append(
            ...makeActionButtons(
                () => editWebsiteMember(record.id),
                () => deleteWebsiteMember(record.id)
            )
        );
    });
}


// ADD or UPDATE a member (same form for both)
if (websiteMemberForm) {
    websiteMemberForm.addEventListener("submit", function (event) {
        event.preventDefault();

        if (!currentWebsite) {
            alert("Please select a website first.");
            return;
        }

        const data = {
            StickerNo: $("memberStickernumber").value.trim(),
            name: $("memberFullName").value.trim(),
            AccountNumber: $("memberAccountNumber").value.trim(),
            Banksite: $("memberBank").value.trim(),
            PhoneNumber: $("memberPhone").value.trim()
        };

        if (
            !data.name ||
            !data.AccountNumber ||
            !data.StickerNo ||
            !data.Banksite ||
            !data.PhoneNumber
        ) {
            alert("Please complete all member details.");
            return;
        }

        const list = memberLists[currentWebsite];

        // UPDATE EXISTING MEMBER
        if (editingMemberId) {
            const member = list.find(
                item => String(item.id) === String(editingMemberId)
            );


            if (!member) {
                alert("Member not found.");
                resetMemberForm();
                return;
            }

            const newMember = {
                id: makeId(),
                ...data,
                Website: currentWebsite
            };

            list.push(newMember);

            if (!saveWebsiteMembers(currentWebsite)) {
                list.pop();
                return;
            }

            logActivity(
                "ADD MEMBER",
                currentWebsite,
                recordLabel(newMember),
                "Added member. Bank: " + data.Banksite
            );

            showToast(currentWebsite + " member added");
            
        } else {
            list.push({ id: makeId(), ...data, Website: currentWebsite });

            if (!saveWebsiteMembers(currentWebsite)) {
                list.pop();
                return;
            }

            showToast(currentWebsite + " member added");
        }

        resetMemberForm();
        displayWebsiteRecords();
        updateDashboard();
    });
}

// EDIT: loads the member into the form above the table
function editWebsiteMember(id) {
    const member = getCurrentWebsiteMembers().find(
        item => String(item.id) === String(id)
    );

    if (!member) {
        alert("Member not found.");
        return;
    }

    editingMemberId = member.id;

    $("memberStickernumber").value = member.stickerNo || "";
    $("memberFullName").value = member.name || "";
    $("memberAccountNumber").value = member.AccountNumber || "";
    $("memberBank").value = member.Banksite || "";
    $("memberPhone").value = member.PhoneNumber || "";

    const submit = websiteMemberForm.querySelector('button[type="submit"]');
    if (submit) submit.textContent = "Update Member";

    $("memberFullName").focus();
    websiteMemberForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function deleteWebsiteMember(id) {
    if (!confirm("Are you sure you want to delete this member?")) return;

    const original = memberLists[currentWebsite];

    memberLists[currentWebsite] = original.filter(
        member => String(member.id) !== String(id)
    );

    if (memberLists[currentWebsite].length === original.length) {
        alert("Member not found.");
        return;
    }

    if (!saveWebsiteMembers(currentWebsite)) {
        memberLists[currentWebsite] = original;
        return;
    }

    const deletedMember = original.find(
    member => String(member.id) === String(id)
    );

    if (deletedMember) {
    logActivity(
        "DELETE MEMBER",
        currentWebsite,
        recordLabel(deletedMember),
        "Deleted member. Bank: " + (deletedMember.Banksite || "")
    );
}

    if (String(editingMemberId) === String(id)) resetMemberForm();

    displayWebsiteRecords();
    updateDashboard();
    showToast("Member deleted");
}

if ($("websiteSearch")) {
    $("websiteSearch").addEventListener("input", displayWebsiteRecords);
}


// =============================================
// 8. BACKUP (downloads all your data as a file)
// =============================================

function exportBackup() {
    const data = { masterList: records };

    websites.forEach(site => {
        data[site + "Members"] = memberLists[site];
    });

    const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json"
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download =
        "phone-master-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(link.href);

    showToast("Backup downloaded");
}

// Adds an "Export Backup" button next to Logout (no HTML change needed)
(function addBackupButton() {
    const nav = document.querySelector("header.topbar nav");
    const logoutButton = document.querySelector(".logout-btn");
    if (!nav || !logoutButton) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "nav-btn";
    button.textContent = "⬇ Backup";
    button.addEventListener("click", exportBackup);

    nav.insertBefore(button, logoutButton);
})();


// =============================================
// 9. SHOW / HIDE PASSWORD
// =============================================

const passwordInput = $("loginPassword");
const togglePassword = $("togglePassword");
const eyeIcon = $("eyeIcon");

const EYE_OPEN = `
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/>
    <circle cx="12" cy="12" r="3"/>`;

const EYE_CLOSED = `
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94"/>
    <path d="M9.88 9.88a3 3 0 0 0 4.24 4.24"/>
    <path d="M3 3l18 18"/>`;

if (passwordInput && togglePassword && eyeIcon) {
    togglePassword.addEventListener("click", function () {
        const hidden = passwordInput.type === "password";

        passwordInput.type = hidden ? "text" : "password";
        eyeIcon.innerHTML = hidden ? EYE_CLOSED : EYE_OPEN;
        togglePassword.setAttribute(
            "aria-label",
            hidden ? "Hide password" : "Show password"
        );
    });
}


// =============================================
// 10. START
// =============================================

updateDashboard();
displayRecords();
window.addEventListener("DOMContentLoaded", checkLogin);


// =============================================
// 11. BULK ADD RECORDS (Website List page)
//     Bank, Account Name, Account Number
// =============================================

(function () {
    const form = $("bulkForm");
    if (!form) return;

    const site = $("bulkWebsite");
    const dateIn = $("bulkDate");
    const text = $("bulkText");
    const info = $("bulkInfo");

    site.innerHTML = $("Website").innerHTML;
    dateIn.value = new Date().toLocaleDateString("en-CA");

    function parseInput(raw) {
        const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const good = [];
        const bad = [];

        const oneLinePerRecord = lines.some(l => /[\t|,]/.test(l));

        if (!oneLinePerRecord) {
            for (let i = 0; i < lines.length; i += 3) {
                const Banksite = lines[i];
                const name = lines[i + 1];
                const AccountNumber = lines[i + 2];

                if (!Banksite || !name || !AccountNumber || !/\d/.test(AccountNumber)) {
                    bad.push("record " + (i / 3 + 1));
                    continue;
                }

                good.push({ Banksite, name, AccountNumber, ExpatName: "", Reason: "" });
            }
        } else {
            lines.forEach((line, i) => {
                const parts = (
                    line.includes("\t") ? line.split("\t") :
                    line.includes("|") ? line.split("|") :
                    line.split(",")
                ).map(p => p.trim());

                const [Banksite, name, AccountNumber, ExpatName = "", ...rest] = parts;
                const Reason = rest.join(", ");

                if (!Banksite || !name || !AccountNumber || !/\d/.test(AccountNumber)) {
                    bad.push("line " + (i + 1));
                    return;
                }

                good.push({ Banksite, name, AccountNumber, ExpatName, Reason });
            });
        }

        return { good, bad };
    }

    function countExisting(list) {
        return list.filter(item =>
            records.some(record =>
                record.Website === site.value &&
                String(record.AccountNumber) === String(item.AccountNumber)
            )
        ).length;
    }

    function updateInfo() {
        if (!text.value.trim()) {
            info.textContent = "";
            info.classList.remove("warn");
            return;
        }

        const { good, bad } = parseInput(text.value);
        const dupes = site.value ? countExisting(good) : 0;

        let message = good.length + " record(s) ready";

        if (dupes) message += " | " + dupes + " already exist";
        if (bad.length) message += " | Check " + bad.join(", ");

        info.textContent = message;
        info.classList.toggle("warn", bad.length > 0 || dupes > 0);
    }

    text.addEventListener("input", updateInfo);
    site.addEventListener("change", updateInfo);

    $("bulkClear").addEventListener("click", function () {
        text.value = "";
        updateInfo();
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const { good, bad } = parseInput(text.value);

        if (!site.value) {
            alert("Please select a website.");
            return;
        }

        if (bad.length) {
            alert("Please check: " + bad.join(", "));
            return;
        }

        if (!good.length) {
            alert("Nothing to add.");
            return;
        }

        const dupes = countExisting(good);

        if (!confirm(
            "Add " + good.length + " records to " + site.value +
            "?\n" + dupes + " possible duplicate(s) are included."
        )) return;

        const backup = records.slice();
        let added = 0;

        good.forEach(item => {
            const duplicate = records.some(record =>
                record.Website === site.value &&
                String(record.AccountNumber) === String(item.AccountNumber)
            );

            if (duplicate) return;

            records.push({
                id: makeId(),
                name: item.name,
                ExpatName: item.ExpatName,
                date: dateIn.value,
                AccountNumber: item.AccountNumber,
                Website: site.value,
                Reason: item.Reason,
                Banksite: item.Banksite
            });

            added++;
        });

        if (!added) {
            alert("All records already exist.");
            return;
        }

        if (!saveData()) {
            records = backup;
            return;
        }

        logActivity(
            "BULK ADD RECORDS",
            site.value,
            added + " records",
            added + " records added successfully."
        );

        text.value = "";
        updateInfo();
        displayRecords();
        displayWebsiteRecords();
        updateDashboard();

        showToast(added + " records added to " + site.value);
    });
})();

// =============================================
// 12. BULK ADD ACCOUNTS -> DEPOSIT / WITHDRAW boxes
//     (Bank, Account Name, Account Number only)
// =============================================

(function () {
    const form = $("memberBulkForm");
    if (!form) return;

    const typeSelect = $("memberBulkType");
    const text = $("memberBulkText");
    const info = $("memberBulkInfo");

    // Reads either layout:
    //  - stacked: Bank / Name / Number on 3 separate lines (every 3 lines = 1 account)
    //  - one line per account, separated by Tab, | or comma
    function parseInput(raw) {
        const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const good = [];
        const bad = [];

        const oneLinePerAccount = lines.some(l => /[\t|,]/.test(l));

        if (!oneLinePerAccount) {
            for (let i = 0; i < lines.length; i += 3) {
                const Banksite = lines[i];
                const name = lines[i + 1];
                const AccountNumber = lines[i + 2];

                if (!Banksite || !name || !AccountNumber || !/\d/.test(AccountNumber)) {
                    bad.push("account " + (i / 3 + 1));
                    continue;
                }
                good.push({ Banksite, name, AccountNumber });
            }
        } else {
            lines.forEach((line, i) => {
                const parts = (line.includes("\t") ? line.split("\t")
                            : line.includes("|")  ? line.split("|")
                            :                       line.split(","))
                              .map(p => p.trim());

                const [Banksite, name, AccountNumber] = parts;

                if (!Banksite || !name || !AccountNumber || !/\d/.test(AccountNumber)) {
                    bad.push("line " + (i + 1));
                    return;
                }
                good.push({ Banksite, name, AccountNumber });
            });
        }

        return { good, bad };
    }

    function countExisting(list) {
        if (!currentWebsite || !window.bankBoxes) return 0;

        return list.filter(item =>
            window.bankBoxes.has(currentWebsite, item.Banksite, item.AccountNumber)
        ).length;
    }

    function updateInfo() {
        if (!text.value.trim()) {
            info.textContent = "";
            info.classList.remove("warn");
            return;
        }

        const { good, bad } = parseInput(text.value);
        const dupes = countExisting(good);

        let message = good.length + " account(s) ready";
        if (dupes) message += " | " + dupes + " already in " + currentWebsite + " (will be skipped)";
        if (bad.length) message += " | Check " + bad.join(", ") + " (needs bank, name, account number)";

        info.textContent = message;
        info.classList.toggle("warn", bad.length > 0 || dupes > 0);
    }

    text.addEventListener("input", updateInfo);

    $("memberBulkClear").addEventListener("click", function () {
        text.value = "";
        updateInfo();
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        if (!window.bankBoxes) {
            alert("bank-boxes.js is not loaded.");
            return;
        }

        if (!currentWebsite) {
            alert("Please select a website first.");
            return;
        }

        if (!typeSelect.value) {
            alert("Please choose DEPOSIT or WITHDRAW.");
            return;
        }

        const { good, bad } = parseInput(text.value);

        if (bad.length) {
            alert(
                "Please check: " + bad.join(", ") +
                "\nEach account needs: Bank, Account Name, Account Number."
            );
            return;
        }

        if (good.length === 0) {
            alert("Nothing to add.");
            return;
        }

        const dupes = countExisting(good);
        let message = "Add " + good.length + " account(s) to " +
                      currentWebsite + " - " + typeSelect.value + "?";
        if (dupes) message += "\n\n" + dupes + " already exist and will be skipped.";
        if (!confirm(message)) return;
         
        const result = window.bankBoxes.addMany(
    currentWebsite,
    typeSelect.value,
    good
        );

        if (result.failed) return;

        if (result.added > 0) {
            logActivity(
                "BULK ADD ACCOUNTS",
                currentWebsite,
                result.added + " accounts",
                "Added " + result.added + " accounts to " +
                typeSelect.value +
                (result.skipped ? ". Skipped: " + result.skipped : "")
            );
            }
        
    });
})();

// Make sure the Activity Log is a top-level page (not inside another page)
(function () {
    const page = document.getElementById("activityLog");
    const footer = document.querySelector(".app-container .footer");

    if (page && footer && page.parentElement !== footer.parentElement) {
        footer.parentElement.insertBefore(page, footer);
    }
})();