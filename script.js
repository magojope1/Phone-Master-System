// ======================================
// PHONE MASTER SYSTEM - COMPLETE SCRIPT
// ======================================


// ======================================
// 1. ADMIN USERS / LOGIN SYSTEM
// ======================================

const adminUsers = [
    { username: "jron", password: "789789" },
    { username: "jl", password: "789789" },
    { username: "russ", password: "789789" }
];

const loginForm = document.getElementById("loginForm");
const loginPage = document.getElementById("loginPage");
const appContainer = document.querySelector(".app-container");

const loginError = document.getElementById("loginError");

function showLogin() {
    if (loginPage) {
        loginPage.style.display = "flex";
    }

    if (appContainer) {
        appContainer.style.display = "none";
    }
}

function showApp() {
    if (loginPage) {
        loginPage.style.display = "none";
    }

    if (appContainer) {
        appContainer.style.display = "block";
    }
}

// SHOW LOGIN
loginPage.classList.add("show-login");
appContainer.classList.remove("show-app");

// SHOW APPLICATION AFTER LOGIN
loginPage.classList.remove("show-login");
appContainer.classList.add("show-app");

// LOGOUT
appContainer.classList.remove("show-app");
loginPage.classList.add("show-login");

// LOGIN
if (loginForm) {
    loginForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const username = document
            .getElementById("loginUsername")
            .value.trim();

        const password = document
            .getElementById("loginPassword")
            .value;

        const validUser = adminUsers.find(user =>
            user.username === username &&
            user.password === password
        );

        if (validUser) {
            sessionStorage.setItem(
                "phoneMasterLogin",
                "true"
            );

            if (loginError) {
                loginError.textContent = "";
            }

            showApp();

            displayRecords();

            showPage("home");
        } else {
            if (loginError) {
                loginError.textContent =
                    "Invalid username or password!";
            }
        }
    });
}


// LOGOUT
function logout() {
    if (!confirm("Are you sure you want to logout?")) {
        return;
    }

    sessionStorage.removeItem("phoneMasterLogin");

    showLogin();

    if (loginForm) {
        loginForm.reset();
    }

    if (loginError) {
        loginError.textContent = "";
    }
}


// CHECK LOGIN SESSION
function checkLogin() {
    const loggedIn =
        sessionStorage.getItem("phoneMasterLogin") === "true";

    if (loggedIn) {
        showApp();
        displayRecords();
        showPage("home");
    } else {
        showLogin();
    }
}

window.addEventListener("DOMContentLoaded", checkLogin);


// ======================================
// 2. LOAD AND SAVE RECORDS
// ======================================

let records = [];

try {
    records = JSON.parse(
        localStorage.getItem("masterList")
    ) || [];

    if (!Array.isArray(records)) {
        records = [];
    }
} catch (error) {
    console.error("Unable to load records:", error);
    records = [];
}

function saveData() {
    try {
        localStorage.setItem(
            "masterList",
            JSON.stringify(records)
        );

        return true;

    } catch (error) {
        alert("Unable to save records. Check your browser storage.");

        console.error(error);

        return false;
    }
}


// ======================================
// 3. HTML ELEMENTS
// ======================================

const recordForm = document.getElementById("recordForm");
const recordTable = document.getElementById("recordTable");
const searchInput = document.getElementById("search");

const websites = [
    "MPOSPORT",
    "QQDEWA",
    "QQSLOT",
    "MPO222",
    "UFO",
    "MPO777",
    "BRANI777",
    "MPOFUN",
    "INDOSLOT",
    "QQ998",
    "MPO888",
    "88PULSA",
    "NEKATWIN",
    "MACANTOGEL",
    "SEPUHPLAY",
    "PERKISWIN",
    "MPOFAFA",
    "MASTERPOKER",
    "99DEWA"
];


// ======================================
// 4. PAGE NAVIGATION
// ======================================

function showPage(pageId) {
    const pages = document.querySelectorAll(".page-view");

    pages.forEach(page => {
        page.classList.remove("active");
    });

    const selectedPage = document.getElementById(pageId);

    if (selectedPage) {
        selectedPage.classList.add("active");
    }

    // Update navigation buttons
    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


// NAVIGATION BUTTONS
document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", function() {
        const page = this.dataset.page;

        if (page) {
            showPage(page);
        }
    });
});


// BACK TO DASHBOARD
function backToDashboard() {
    showPage("dashboard");
}


// ======================================
// 5. DISPLAY MAIN RECORDS
// ======================================

function displayRecords() {
    if (!recordTable) return;

    recordTable.innerHTML = "";

    const searchValue = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const filteredRecords = records.filter(record => {
        return (
            (record.name || "").toLowerCase().includes(searchValue) ||
            (record.AccountNumber || "").toLowerCase().includes(searchValue) ||
            (record.Website || "").toLowerCase().includes(searchValue) ||
            (record.Reason || "").toLowerCase().includes(searchValue) ||
            (record.date || "").toLowerCase().includes(searchValue) ||
            (record.Banksite || "").toLowerCase().includes(searchValue)
        );
    });

    if (filteredRecords.length === 0) {
        recordTable.innerHTML = `
            <tr>
                <td colspan="8">No records found.</td>
            </tr>
        `;

        updateDashboard();
        return;
    }

    filteredRecords.forEach((record, index) => {

        const row = recordTable.insertRow();

        const values = [
            index + 1,
            record.date || "",
            record.AccountNumber || "",
            record.name || "",
            record.Website || "",
            record.Reason || "",
            record.Banksite || ""
        ];

        values.forEach(value => {
            const cell = row.insertCell();

            cell.textContent = value;
        });

        const actionCell = row.insertCell();

        // EDIT BUTTON
        const editButton = document.createElement("button");

        editButton.textContent = "✏️ Edit";
        editButton.type = "button";
        editButton.className = "edit-btn";

        editButton.addEventListener("click", function() {
            editRecord(record.id);
        });

        // DELETE BUTTON
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "🗑 Delete";
        deleteButton.type = "button";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", function() {
            deleteRecord(record.id);
        });

        actionCell.append(editButton, deleteButton);
    });

    updateDashboard();
}


// ======================================
// 6. UPDATE DASHBOARD COUNTS
// ======================================

function updateDashboard() {

    const totalElement = document.getElementById("total");

    if (totalElement) {
        totalElement.textContent = records.length;
    }

    websites.forEach(website => {

        const element = document.getElementById(website);

        if (element) {

            const count = records.filter(record =>
                record.Website === website
            ).length;

            element.textContent = count;
        }
    });
}


// ======================================
// 7. ADD / UPDATE RECORD
// ======================================

if (recordForm) {

    recordForm.addEventListener("submit", function(event) {

        event.preventDefault();

        const editId = document.getElementById("editId").value;

        const record = {

            id: editId || (
                window.crypto && window.crypto.randomUUID
                    ? window.crypto.randomUUID()
                    : Date.now().toString()
            ),

            name: document.getElementById("name").value.trim(),

            date: document.getElementById("recordDate").value,

            AccountNumber: document
                .getElementById("Account Number")
                .value.trim(),

            Website: document.getElementById("Website").value,

            Reason: document
                .getElementById("Reason / Remarks")
                .value.trim(),

            Banksite: document
                .getElementById("Banksite")
                .value.trim()
        };

        // VALIDATION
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

        // UPDATE RECORD
        if (editId) {

            const index = records.findIndex(
                item => item.id === editId
            );

            if (index !== -1) {
                records[index] = record;
            }

        } else {

            // ADD NEW RECORD
            records.push(record);
        }

        // SAVE
        if (!saveData()) {
            return;
        }

        recordForm.reset();

        document.getElementById("editId").value = "";

        const saveButton = document.getElementById("saveButton");

        if (saveButton) {
            saveButton.textContent = "+ Add Record";
        }

        displayRecords();

        displayWebsiteRecords();

        alert(
            editId
                ? "Record updated successfully!"
                : "Record added successfully!"
        );
    });
}


// ======================================
// 8. EDIT RECORD
// ======================================

function editRecord(id) {

    const record = records.find(item => item.id === id);

    if (!record) {
        alert("Record not found.");
        return;
    }

    document.getElementById("editId").value = record.id;

    document.getElementById("name").value =
        record.name || "";

    document.getElementById("recordDate").value =
        record.date || "";

    document.getElementById("Account Number").value =
        record.AccountNumber || "";

    document.getElementById("Website").value =
        record.Website || "";

    document.getElementById("Reason / Remarks").value =
        record.Reason || "";

    document.getElementById("Banksite").value =
        record.Banksite || "";

    const saveButton = document.getElementById("saveButton");

    if (saveButton) {
        saveButton.textContent = "Update Record";
    }

    showPage("websiteList");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


// ======================================
// 9. DELETE RECORD
// ======================================

function deleteRecord(id) {

    if (!confirm("Are you sure you want to delete this record?")) {
        return;
    }

    records = records.filter(record => record.id !== id);

    if (saveData()) {

        displayRecords();

        displayWebsiteRecords();

        alert("Record deleted successfully!");
    }
}


// ======================================
// 10. MAIN SEARCH
// ======================================

if (searchInput) {
    searchInput.addEventListener("input", displayRecords);
}


// ======================================
// 11. WEBSITE DETAILS SYSTEM
// ======================================

let currentWebsite = "";

function openWebsite(website) {

    currentWebsite = website;

    showPage("websiteDetails");

    const selectedWebsite =
        document.getElementById("selectedWebsite");

    const websiteTableTitle =
        document.getElementById("websiteTableTitle");

    const websiteSearchInput =
        document.getElementById("websiteSearch");

    if (selectedWebsite) {
        selectedWebsite.textContent = website;
    }

    if (websiteTableTitle) {
        websiteTableTitle.textContent = website + " Records";
    }

    if (websiteSearchInput) {
        websiteSearchInput.value = "";
    }

    displayWebsiteRecords();
}


// ======================================
// 12. DISPLAY WEBSITE RECORDS
// ======================================

function displayWebsiteRecords() {

    const table = document.getElementById("websiteRecordTable");

    const searchElement = document.getElementById("websiteSearch");

    const totalElement = document.getElementById("websiteTotal");

    if (!table) return;

    const websiteRecords = records.filter(record =>
        (record.Website || "").toUpperCase() ===
        currentWebsite.toUpperCase()
    );

    const search = searchElement
        ? searchElement.value.toLowerCase().trim()
        : "";

    const filteredRecords = websiteRecords.filter(record => {

        return (
            (record.name || "").toLowerCase().includes(search) ||
            (record.AccountNumber || "").toLowerCase().includes(search) ||
            (record.Reason || "").toLowerCase().includes(search) ||
            (record.date || "").toLowerCase().includes(search) ||
            (record.Banksite || "").toLowerCase().includes(search)
        );
    });

    if (totalElement) {
        totalElement.textContent = websiteRecords.length;
    }

    table.innerHTML = "";

    if (filteredRecords.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5">
                    No records found for ${currentWebsite}.
                </td>
            </tr>
        `;

        return;
    }

    filteredRecords.forEach((record, index) => {

        const row = document.createElement("tr");

        const values = [
            index + 1,
            record.date || "",
            record.AccountNumber || "",
            record.name || "",
            record.Reason || ""
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        table.appendChild(row);
    });
}


// ======================================
// 13. WEBSITE SEARCH
// ======================================

const websiteSearch = document.getElementById("websiteSearch");

if (websiteSearch) {
    websiteSearch.addEventListener("input", displayWebsiteRecords);
}


// ======================================
// 14. INITIAL DISPLAY
// ======================================

// ======================================
// 15. SHOW / HIDE PASSWORD
// ======================================

const passwordInput = document.getElementById("loginPassword");
const togglePassword = document.getElementById("togglePassword");
const eyeIcon = document.getElementById("eyeIcon");

if (passwordInput && togglePassword && eyeIcon) {

    togglePassword.addEventListener("click", function () {

        if (passwordInput.type === "password") {

            passwordInput.type = "text";

            eyeIcon.innerHTML = `
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20
                c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94"/>
                <path d="M9.88 9.88a3 3 0 0 0 4.24 4.24"/>
                <path d="M3 3l18 18"/>
            `;

            togglePassword.setAttribute("aria-label", "Hide password");

        } else {

            passwordInput.type = "password";

            eyeIcon.innerHTML = `
                <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/>
                <circle cx="12" cy="12" r="3"/>
            `;

            togglePassword.setAttribute("aria-label", "Show password");
        }
    });
}

displayRecords();