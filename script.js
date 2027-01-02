// =============================================
// PHONE MASTER SYSTEM - script.js
// Login, shared data and the Activity Log are handled by
// firebase-sync.js (the log is written automatically there).
// =============================================

const $ = id => document.getElementById(id);


// =============================================
// 1. LOGIN (handled by Firebase - see firebase-sync.js)
// =============================================

const loginForm = $("loginForm");
const loginPage = $("loginPage");
const appContainer = document.querySelector(".app-container");
const loginError = $("loginError");
const loginUserInput = $("loginUsername");
const loginPassInput = $("loginPassword");

function showLogin() {
    if (loginPage) loginPage.style.display = "flex";
    if (appContainer) appContainer.style.display = "none";
}

function showApp() {
    if (loginPage) loginPage.style.display = "none";
    if (appContainer) appContainer.style.display = "block";
}

// Show the password box only for admin usernames
function syncPasswordBox() {
    if (!loginPassInput || !loginUserInput) return;

    const needsPassword = !!(
        window.cloud && window.cloud.isAdminName(loginUserInput.value)
    );

    loginPassInput.style.display = needsPassword ? "" : "none";
    if (!needsPassword) loginPassInput.value = "";
}

if (loginUserInput) {
    loginUserInput.addEventListener("input", syncPasswordBox);
    loginUserInput.addEventListener("change", syncPasswordBox);
}

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!window.cloud) {
            if (loginError) {
                loginError.textContent =
                    "Still connecting... please try again in a moment.";
            }
            return;
        }

        const username = (loginUserInput?.value || "").trim();
        const password = loginPassInput?.value || "";

        if (loginError) loginError.textContent = "Signing in...";

        try {
            const result = await window.cloud.login(username, password);
            if (!result.ok && loginError) loginError.textContent = result.message;
        } catch (error) {
            console.error(error);
            if (loginError) loginError.textContent = "Login failed. Please try again.";
        }
    });
}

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
    syncPasswordBox();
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
// PRELOADED MEMBER RECORDS
// =============================================

const initialMemberRecords = {
    MPOSPORT: [],
    QQDEWA: [],
    QQSLOT: [],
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
    UGRAJA: []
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
        importedIds = JSON.parse(localStorage.getItem(markerKey) || "[]");
    } catch (error) {
        importedIds = [];
    }

    if (!Array.isArray(importedIds)) importedIds = [];

    // Import new records from JavaScript
    const codeRecords = initialMemberRecords[site] || [];

    codeRecords.forEach(member => {
        const seedId =
            "code-" + site + "-" + member.Banksite + "-" + member.AccountNumber;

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
            list.push({ ...member, id: seedId, Website: site });
        }

        importedIds.push(seedId);
    });

    // Save merged records
    if (saveList(storageKey, list)) {
        localStorage.setItem(markerKey, JSON.stringify(importedIds));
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
        (sum, site) => sum + (memberLists[site] ? memberLists[site].length : 0), 0
    );

    if (totalElement) totalElement.textContent = totalMembers;

    websites.forEach(site => {
        const element = $(site);
        if (element) element.textContent = memberLists[site] ? memberLists[site].length : 0;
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
            '<tr><td colspan="9">No records found.</td></tr>';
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

        // Expat Name and Reason are optional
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
            record.StickerNo,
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

        if (editingMemberId) {
            // UPDATE the existing member
            const member = list.find(
                item => String(item.id) === String(editingMemberId)
            );

            if (!member) {
                alert("Member not found.");
                resetMemberForm();
                return;
            }

            const original = { ...member };
            Object.assign(member, data);

            if (!saveWebsiteMembers(currentWebsite)) {
                Object.assign(member, original);
                return;
            }

            showToast("Member updated");
        } else {
            // ADD a new member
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

    $("memberStickernumber").value = member.StickerNo || "";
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

    // DEPOSIT / WITHDRAW additions, edits and deletions (from bank-boxes.js)
    try {
        data.bankBoxOverrides_v1 = JSON.parse(
            localStorage.getItem("bankBoxOverrides_v1") || "{}"
        );
    } catch (error) {
        data.bankBoxOverrides_v1 = {};
    }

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

// Adds a "Backup" button next to Logout (no HTML change needed)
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
// 9. START
// =============================================

updateDashboard();
displayRecords();
window.addEventListener("DOMContentLoaded", checkLogin);


// =============================================
// 10. BULK ADD RECORDS (Website List page)
//     Bank, Account Name, Account Number
//     (optional on one line: Expat Name, Reason)
// =============================================

(function () {
    const form = $("bulkForm");
    if (!form) return;

    const site = $("bulkWebsite");
    const dateIn = $("bulkDate");
    const text = $("bulkText");
    const info = $("bulkInfo");

    // Reuse the website list from the single-record form
    site.innerHTML = $("Website").innerHTML;

    // Today's date in local time (yyyy-mm-dd)
    dateIn.value = new Date().toLocaleDateString("en-CA");

    // Reads either layout:
    //  - stacked: Bank / Name / Number on 3 lines (every 3 lines = 1 record)
    //  - one line per record, separated by Tab, | or comma:
    //    Bank, Name, Account Number, [Expat Name], [Reason]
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
                    line.includes("|")  ? line.split("|")  :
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

    function exists(accountNumber) {
        return records.some(record =>
            record.Website === site.value &&
            String(record.AccountNumber) === String(accountNumber)
        );
    }

    function countExisting(list) {
        return list.filter(item => exists(item.AccountNumber)).length;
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
        if (dupes) message += " | " + dupes + " already in " + site.value + " (will be skipped)";
        if (bad.length) {
            message += " | Check " + bad.join(", ") +
                       " (needs bank, name, account number)";
        }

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

        if (!site.value) {
            alert("Please select a website.");
            return;
        }

        const { good, bad } = parseInput(text.value);

        if (bad.length) {
            alert(
                "Please check: " + bad.join(", ") +
                "\nEach record needs: Bank, Account Name, Account Number."
            );
            return;
        }

        if (good.length === 0) {
            alert("Nothing to add.");
            return;
        }

        const dupes = countExisting(good);
        let message = "Add " + good.length + " record(s) to " + site.value + "?";
        if (dupes) {
            message += "\n\n" + dupes + " already exist for this website and will be skipped.";
        }
        if (!confirm(message)) return;

        const backup = records.slice();
        let added = 0;

        good.forEach(item => {
            // also skips duplicates inside the pasted list itself
            if (exists(item.AccountNumber)) return;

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

        if (added === 0) {
            alert("All records already exist.");
            return;
        }

        if (!saveData()) {
            records = backup;
            return;
        }

        text.value = "";
        updateInfo();
        displayRecords();
        displayWebsiteRecords();
        updateDashboard();

        showToast(added + " records added to " + site.value);
    });
})();


// =============================================
// 11. BULK ADD ACCOUNTS -> DEPOSIT / WITHDRAW boxes
//     (Bank, Account Name, Account Number only)
// =============================================

(function () {
    const form = $("memberBulkForm");
    if (!form) return;

    const typeSelect = $("memberBulkType");
    const text = $("memberBulkText");
    const info = $("memberBulkInfo");

    // Reads either layout:
    //  - stacked: Bank / Name / Number on 3 lines (every 3 lines = 1 account)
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
                const parts = (
                    line.includes("\t") ? line.split("\t") :
                    line.includes("|")  ? line.split("|")  :
                                          line.split(",")
                ).map(p => p.trim());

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
        if (bad.length) {
            message += " | Check " + bad.join(", ") +
                       " (needs bank, name, account number)";
        }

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

        text.value = "";
        updateInfo();

        showToast(
            result.added + " added to " + typeSelect.value +
            (result.skipped ? " (" + result.skipped + " skipped, already exist)" : "")
        );
    });
})();


// =============================================
// 12. Make sure the Activity Log is a top-level page
//     (not nested inside another page)
// =============================================

(function () {
    const page = document.getElementById("activityLog");
    const footer = document.querySelector(".app-container .footer");

    if (page && footer && page.parentElement !== footer.parentElement) {
        footer.parentElement.insertBefore(page, footer);
    }
})();