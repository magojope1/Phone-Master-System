// =============================================
// BANK ACCOUNT BOXES (DEPOSIT + WITHDRAW)
// Load AFTER data.js and script.js.
// Shows the accounts from data.js under the member table of
// the selected website, with Edit / Delete / Copy buttons.
// Edits and deletions are saved in this browser (localStorage);
// data.js itself is never changed.
// =============================================

(function () {
    "use strict";

    if (typeof bankAccounts === "undefined") {
        console.error("bank-boxes.js: data.js is not loaded (bankAccounts is missing).");
        return;
    }

    const STORAGE_KEY = "bankBoxOverrides_v1";
    const TYPES = ["DEPOSIT", "WITHDRAW"];

    // [label, field, width of edit input]
    const COLUMNS = [
        ["STICKER NO", "StickerNo", 7],
        ["BANK", "Banksite", 10],
        ["ACCOUNT NAME", "name", 22],
        ["ACCOUNT NUMBER", "AccountNumber", 16],
        ["NO HP", "PhoneNumber", 14],
        ["STATUS", "status", 8]
    ];

    // ---------- saved edits / deletions ----------
    function loadState() {
        try {
            const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
            return {
                edits: s.edits && typeof s.edits === "object" ? s.edits : {},
                deleted: Array.isArray(s.deleted) ? s.deleted : [],
                added: Array.isArray(s.added) ? s.added : []
            };
        } catch (error) {
            return { edits: {}, deleted: [], added: [] };
        }
    }

    let state = loadState();

    function saveState() {
    try {
        const json = JSON.stringify(state);
        localStorage.setItem(STORAGE_KEY, json);
        if (window.cloudSave) window.cloudSave(STORAGE_KEY, json);
        return true;
    } catch (error) {
        console.error(error);
        alert("Unable to save. Check your browser storage.");
        return false;
    }
}

    // ---------- give every account from data.js a stable id ----------
    const seeded = {};   // "SITE|TYPE" -> [{ id, orig }]
    Object.keys(bankAccounts).forEach(site => {
        TYPES.forEach(type => {
            const seen = {};
            seeded[site + "|" + type] = (bankAccounts[site][type] || []).map(r => {
                const base = [site, type, r.Banksite, r.AccountNumber, r.name].join("|");
                seen[base] = (seen[base] || 0) + 1;
                return { id: base + "#" + seen[base], orig: r };
            });
        });
    });

    function currentRows(site, type) {
        const added = state.added
            .filter(a => a.site === site && a.type === type)
            .map(a => ({ id: a.id, orig: a.rec }));

        return (seeded[site + "|" + type] || []).concat(added)
            .filter(item => !state.deleted.includes(item.id))
            .map(item => ({ id: item.id, rec: Object.assign({}, item.orig, state.edits[item.id]) }));
    }

    // ---------- styles ----------
    const style = document.createElement("style");
    style.textContent = `
        .bank-box { margin-top: 28px; }
        .bank-box h3 { margin: 0 0 10px; display: flex; align-items: center; gap: 10px; }
        .bank-box .bank-count {
            font-size: 13px; padding: 2px 10px; border-radius: 999px;
            background: rgba(128,128,128,.2);
        }
        .bank-box .copy-btn, .bank-box .bank-save, .bank-box .bank-cancel {
            cursor: pointer; border: 1px solid rgba(128,128,128,.5);
            background: transparent; color: inherit; border-radius: 6px;
            padding: 2px 8px; margin-left: 8px; font-size: 12px;
        }
        #memberType, .bank-box select.bank-edit-input {
            padding: 10px 12px; border-radius: 8px; color: #fff;
            background: #0b1b33; border: 1px solid rgba(128,128,128,.5);
            color-scheme: dark;
        }
        .bank-box select.bank-edit-input { padding: 4px 8px; }
        #memberType option, .bank-box select.bank-edit-input option {
            background: #0b1b33; color: #fff;
        }
        #memberType option[value=""] { color: #9aa7b8; }
        #memberType option[value="DEPOSIT"],  #memberType.is-deposit  { color: #3dff7f; font-weight: bold; }
        #memberType option[value="WITHDRAW"], #memberType.is-withdraw { color: #ffb74d; font-weight: bold; }
        #memberType option:checked { background: #1e5bd8; color: #fff; }
        .bank-box tr.is-inactive td:not(.status-cell) { opacity: .55; }
        .bank-box .status-btn {
            cursor: pointer; border: 1px solid; border-radius: 999px;
            padding: 3px 14px; font-size: 12px; font-weight: bold; min-width: 78px;
        }
        .bank-box .status-btn.is-active { background: rgba(0,200,83,.18); color: #3dff7f; border-color: #00c853; }
        .bank-box .status-btn.is-off    { background: rgba(255,82,82,.15); color: #ff6b6b; border-color: #ff5252; }
        .bank-box .status-btn.is-unset  { background: rgba(128,128,128,.15); color: inherit; border-color: rgba(128,128,128,.6); }
        .bank-box td input.bank-edit-input { width: 100%; min-width: 60px; box-sizing: border-box; }
        .bank-box td.bank-actions { white-space: nowrap; }
        .bank-box td.bank-actions button { margin-right: 6px; }
    `;
    document.head.appendChild(style);

    // ---------- build the two boxes once ----------
    const tableBox = document.querySelector("#websiteDetails .table-box");
    const memberTableContainer = tableBox && tableBox.querySelector(".table-container");
    if (!tableBox || !memberTableContainer) {
        console.error("bank-boxes.js: website details table not found.");
        return;
    }

    function makeBox(type) {
        const box = document.createElement("div");
        box.className = "bank-box";
        box.id = "bankBox" + type;

        const title = document.createElement("h3");
        title.textContent = type + " ACCOUNTS ";
        const count = document.createElement("span");
        count.className = "bank-count";
        count.id = "bankCount" + type;
        title.appendChild(count);
        box.appendChild(title);

        const wrap = document.createElement("div");
        wrap.className = "table-container";
        const table = document.createElement("table");

        const head = table.createTHead().insertRow();
        COLUMNS.concat([["ACTION"]]).forEach(([label]) => {
            const th = document.createElement("th");
            th.textContent = label;
            head.appendChild(th);
        });

        const tbody = document.createElement("tbody");
        tbody.id = "bankBody" + type;
        table.appendChild(tbody);

        wrap.appendChild(table);
        box.appendChild(wrap);
        return box;
    }

    // DEPOSIT first, WITHDRAW after it, both right after the member table
    memberTableContainer.after(makeBox("DEPOSIT"), makeBox("WITHDRAW"));

    // ---------- extra total cards (next to the "Total Records" card) ----------
    function makeStatCard(id, title) {
        const card = document.createElement("div");
        card.className = "card total-card";

        const h3 = document.createElement("h3");
        h3.textContent = title;
        const number = document.createElement("h1");
        number.id = id;
        number.textContent = "0";
        const note = document.createElement("span");
        note.textContent = "Selected Website";

        card.append(h3, number, note);
        return card;
    }

    const statsBox = document.querySelector("#websiteDetails .stats");
    if (statsBox) {
        statsBox.append(
            makeStatCard("bankStatDEPOSIT", "Deposit Accounts"),
            makeStatCard("bankStatWITHDRAW", "Withdraw Accounts"),
            makeStatCard("bankStatTOTAL", "Total Bank Accounts")
        );
    }

    // ---------- helpers ----------
    function currentSite() {
        const el = document.getElementById("selectedWebsite");
        return el ? el.textContent.trim().toUpperCase() : "";
    }

    function copyText(text, button) {
        const done = () => {
            const old = button.textContent;
            button.textContent = "Copied";
            setTimeout(() => { button.textContent = old; }, 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, () => {});
        }
    }

    function actionButton(className, text, handler) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = text;
        button.addEventListener("click", handler);
        return button;
    }

    // only one row is edited at a time
    let editing = null;   // { type, id }

        // ---------- activity log helpers ----------
    function findAccount(id) {
        const site = currentSite();
        for (const type of TYPES) {
            const hit = currentRows(site, type).find(item => item.id === id);
            if (hit) return { type, rec: hit.rec };
        }
        return null;
    }

    function accountLabel(rec) {
        return (rec.name || "") + " (" + (rec.Banksite || "") + " " + (rec.AccountNumber || "") + ")";
    }

    function diffAccount(before, after) {
        const changes = [];
        COLUMNS.forEach(([label, key]) => {
            const a = String(before[key] ?? "").trim();
            const b = String(after[key] ?? "").trim();
            if (a !== b) changes.push(label + ': "' + a + '" → "' + b + '"');
        });
        return changes.join("; ");
    }

    function logAccount(action, site, type, rec, details) {
        if (typeof logActivity === "function") {
            logActivity(action + " " + type, site, accountLabel(rec), details || "");
        }
    }

    // ---------- actions ----------
        function saveEdit(id, row) {
        const updated = {};
        row.querySelectorAll(".bank-edit-input").forEach(input => {
            updated[input.dataset.field] = input.value.trim();
        });
        updated.name = (updated.name || "").toUpperCase();
        updated.Banksite = (updated.Banksite || "").toUpperCase();

        if (!updated.name || !updated.AccountNumber) {
            alert("Account name and account number are required.");
            return;
        }

        const found = findAccount(id);
        const backup = state.edits[id];
        state.edits[id] = updated;
        if (!saveState()) {
            if (backup === undefined) delete state.edits[id]; else state.edits[id] = backup;
            return;
        }

        if (found) {
            const changes = diffAccount(found.rec, updated);
            if (changes) logAccount("EDIT", currentSite(), found.type, updated, changes);
        }

        editing = null;
        renderBankBoxes();
    }

    function toggleStatus(id, current) {
        const next = String(current).toLowerCase() === "active" ? "Inactive" : "Active";
        const found = findAccount(id);
        const backup = state.edits[id];
        state.edits[id] = Object.assign({}, backup, { status: next });
        if (!saveState()) {
            if (backup === undefined) delete state.edits[id]; else state.edits[id] = backup;
            return;
        }

        if (found) {
            logAccount("STATUS", currentSite(), found.type, found.rec,
                'Status: "' + (current || "Not set") + '" → "' + next + '"');
        }

        renderBankBoxes();
    }

    function deleteAccount(id) {
        if (!confirm("Are you sure you want to delete this account?")) return;

        const found = findAccount(id);
        const addedIndex = state.added.findIndex(a => a.id === id);
        if (addedIndex !== -1) {
            const [removed] = state.added.splice(addedIndex, 1);
            if (!saveState()) { state.added.splice(addedIndex, 0, removed); return; }
        } else {
            state.deleted.push(id);
            if (!saveState()) { state.deleted.pop(); return; }
        }

        if (found) logAccount("DELETE", currentSite(), found.type, found.rec, "");

        if (editing && editing.id === id) editing = null;
        renderBankBoxes();
    }

    // ---------- render ----------
    function renderType(site, type, search) {
        const body = document.getElementById("bankBody" + type);
        const countEl = document.getElementById("bankCount" + type);
        const all = currentRows(site, type);

        const stat = document.getElementById("bankStat" + type);
        if (stat) stat.textContent = all.length;

        const rows = all.filter(item =>
            (editing && editing.id === item.id) || !search ||
            COLUMNS.some(([, key]) =>
                String(item.rec[key] || "").toLowerCase().includes(search))
        );

        countEl.textContent = search ? rows.length + " of " + all.length : all.length;
        body.innerHTML = "";

        if (rows.length === 0) {
            const row = body.insertRow();
            const cell = row.insertCell();
            cell.colSpan = COLUMNS.length + 1;
            cell.textContent = all.length === 0
                ? "No " + type + " accounts for this website."
                : "No matching accounts.";
            return;
        }

        rows.forEach(({ id, rec }) => {
            const row = body.insertRow();
            const isEditing = editing && editing.id === id;
            if (!isEditing && String(rec.status).toLowerCase() === "inactive") {
                row.className = "is-inactive";
            }

            COLUMNS.forEach(([, key, size]) => {
                const cell = row.insertCell();
                if (key === "status") cell.className = "status-cell";

                if (isEditing && key === "status") {
                    const select = document.createElement("select");
                    select.className = "bank-edit-input";
                    select.dataset.field = key;
                    ["Active", "Inactive"].forEach(value => {
                        const option = document.createElement("option");
                        option.value = value;
                        option.textContent = value;
                        select.appendChild(option);
                    });
                    select.value = String(rec[key]).toLowerCase() === "active" ? "Active" : "Inactive";
                    cell.appendChild(select);
                    return;
                }

                if (isEditing) {
                    const input = document.createElement("input");
                    input.type = "text";
                    input.className = "bank-edit-input";
                    input.dataset.field = key;
                    input.size = size;
                    input.value = rec[key] || "";
                    cell.appendChild(input);
                    return;
                }

                if (key === "status") {
                    const value = String(rec[key] || "").trim();
                    const isActive = value.toLowerCase() === "active";
                    const button = actionButton(
                        "status-btn " + (isActive ? "is-active" : value ? "is-off" : "is-unset"),
                        value || "Not set",
                        () => toggleStatus(id, value));
                    button.title = isActive ? "Click to make Inactive" : "Click to make Active";
                    cell.appendChild(button);
                    return;
                }

                cell.textContent = rec[key] || "";
                if (key === "AccountNumber" && rec[key]) {
                    cell.appendChild(actionButton("copy-btn", "Copy",
                        function () { copyText(rec[key], this); }));
                }
            });

            const actions = row.insertCell();
            actions.className = "bank-actions";

            if (isEditing) {
                actions.append(
                    actionButton("bank-save", "💾 Save", () => saveEdit(id, row)),
                    actionButton("bank-cancel", "Cancel", () => { editing = null; renderBankBoxes(); })
                );
            } else {
                actions.append(
                    actionButton("edit-btn", "✏️ Edit", () => { editing = { type, id }; renderBankBoxes(); }),
                    actionButton("delete-btn", "🗑 Delete", () => deleteAccount(id))
                );
            }
        });
    }

    function renderBankBoxes() {
        const site = currentSite();
        const search = (document.getElementById("websiteSearch")?.value || "")
            .toLowerCase().trim();
        TYPES.forEach(type => renderType(site, type, search));

        const total = document.getElementById("bankStatTOTAL");
        if (total) {
            total.textContent = TYPES.reduce(
                (sum, type) => sum + currentRows(site, type).length, 0);
        }

        refreshTotals();
    }

    // ---------- "Add Member" form: new members go straight into DEPOSIT / WITHDRAW ----------
    memberTableContainer.style.display = "none";      // the old member table is hidden

    const memberForm = document.getElementById("websiteMemberForm");
    if (memberForm) {
        const typeSelect = document.createElement("select");
        typeSelect.id = "memberType";
        typeSelect.required = true;
        [["", "Select DEPOSIT / WITHDRAW"], ["DEPOSIT", "DEPOSIT"], ["WITHDRAW", "WITHDRAW"]]
            .forEach(([value, text]) => {
                const option = document.createElement("option");
                option.value = value;
                option.textContent = text;
                typeSelect.appendChild(option);
            });
        memberForm.insertBefore(typeSelect, memberForm.querySelector('button[type="submit"]'));

        function colourSelect() {
            typeSelect.classList.toggle("is-deposit", typeSelect.value === "DEPOSIT");
            typeSelect.classList.toggle("is-withdraw", typeSelect.value === "WITHDRAW");
        }
        typeSelect.addEventListener("change", colourSelect);
        memberForm.addEventListener("reset", () => setTimeout(colourSelect, 0));

        // runs before script.js so the member is NOT added to the old member list
        document.addEventListener("submit", function (event) {
            if (event.target !== memberForm) return;
            event.preventDefault();
            event.stopPropagation();
            addAccount();
        }, true);
    }

    function addAccount() {
        const site = currentSite();
        if (!site) { alert("Please select a website first."); return; }

        const value = id => (document.getElementById(id)?.value || "").trim();
        const type = value("memberType");
        const rec = {
            StickerNo: value("memberStickernumber"),
            name: value("memberFullName").toUpperCase(),
            AccountNumber: value("memberAccountNumber").replace(/\s+/g, ""),
            Banksite: value("memberBank").toUpperCase(),
            PhoneNumber: value("memberPhone").replace(/\s+/g, ""),
            activeUntil: "",
            status: "Active"
        };

        if (!TYPES.includes(type) || !rec.name || !rec.AccountNumber || !rec.Banksite) {
            alert("Please complete all details and choose DEPOSIT or WITHDRAW.");
            return;
        }

        const key = accountKey(rec);
        if (TYPES.some(t => currentRows(site, t).some(item => accountKey(item.rec) === key))) {
            alert("This account already exists in " + site + ".");
            return;
        }

        const id = "added-" + ((window.crypto && crypto.randomUUID)
            ? crypto.randomUUID()
            : Date.now() + "-" + Math.random().toString(16).slice(2));

        state.added.push({ id, site, type, rec });
        if (!saveState()) { state.added.pop(); return; }
        logAccount("ADD", site, type, rec, "");

        memberForm.reset();
        const search = document.getElementById("websiteSearch");
        if (search) search.value = "";
        editing = null;
        renderBankBoxes();
        if (typeof showToast === "function") showToast("Added to " + type + " accounts");
    }

    // ---------- totals shown in the green cards (website page + Dashboard) ----------
    // total = deposit accounts + withdraw accounts + members from script.js
    // that are not already one of those bank accounts (so nothing is counted twice)
    function accountKey(r) {
        return String(r.Banksite || "").trim().toUpperCase() + "|" +
               String(r.AccountNumber || "").trim();
    }

    function siteTotal(site) {
        const rows = [];
        TYPES.forEach(type => currentRows(site, type).forEach(item => rows.push(item.rec)));
        const bankKeys = new Set(rows.map(accountKey));

        const members = (typeof memberLists !== "undefined" && memberLists[site]) || [];
        const extra = members.filter(m => !bankKeys.has(accountKey(m))).length;

        return rows.length + extra;
    }

    function setText(el, value) {
        if (el && el.textContent !== String(value)) el.textContent = value;
    }

    function refreshTotals() {
        const sites = (typeof websites !== "undefined") ? websites : Object.keys(bankAccounts);

        let sum = 0;
        sites.forEach(site => {
            const n = siteTotal(site);
            sum += n;
            setText(document.getElementById(site), n);          // Dashboard website card
        });
        setText(document.getElementById("total"), sum);          // Dashboard "Total Phones Records"

        const site = currentSite();
        if (site) setText(document.getElementById("websiteTotal"), siteTotal(site)); // website page card
    }

    // script.js rewrites these numbers (on load, add, delete, search...),
    // so watch them and put the combined total back
    (function watchTotals() {
        const sites = (typeof websites !== "undefined") ? websites : Object.keys(bankAccounts);
        const ids = ["total", "websiteTotal"].concat(sites);
        const observer = new MutationObserver(refreshTotals);
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) observer.observe(el, { childList: true, characterData: true, subtree: true });
        });
    })();

    // ---------- keep in sync with script.js ----------
    // 1) when a website is opened (script.js writes the name into #selectedWebsite)
    const selected = document.getElementById("selectedWebsite");
    if (selected) {
        new MutationObserver(() => { editing = null; renderBankBoxes(); })
            .observe(selected, { childList: true, characterData: true, subtree: true });
    }

    // 2) when the search box is used
    const searchBox = document.getElementById("websiteSearch");
    if (searchBox) searchBox.addEventListener("input", () => { editing = null; renderBankBoxes(); });

    renderBankBoxes();

        // ---------- used by the Bulk Add Members box in script.js ----------
    window.bankBoxes = {
        // is this bank + account number already on this website?
        has: function (site, banksite, accountNumber) {
            const key = accountKey({ Banksite: banksite, AccountNumber: accountNumber });
            return TYPES.some(t =>
                currentRows(site, t).some(item => accountKey(item.rec) === key));
        },

                reload: function () {
            state = loadState();
            if (editing) { refreshTotals(); return; }   // don't disturb a row being edited
            renderBankBoxes();
        },

        // add many accounts to DEPOSIT or WITHDRAW of one website
        addMany: function (site, type, list) {
            if (!site || !TYPES.includes(type)) return { added: 0, skipped: list.length, failed: true };

            const existing = new Set();
            TYPES.forEach(t => currentRows(site, t).forEach(item => existing.add(accountKey(item.rec))));

            const startLength = state.added.length;
            let skipped = 0;

            list.forEach(r => {
                const rec = {
                    StickerNo: String(r.StickerNo || "").trim(),
                    name: String(r.name || "").trim().toUpperCase(),
                    AccountNumber: String(r.AccountNumber || "").replace(/\s+/g, ""),
                    Banksite: String(r.Banksite || "").trim().toUpperCase(),
                    PhoneNumber: String(r.PhoneNumber || "").replace(/\s+/g, ""),
                    activeUntil: "",
                    status: "Active"
                };

                const key = accountKey(rec);
                if (existing.has(key)) { skipped++; return; }
                existing.add(key);

                const id = "added-" + ((window.crypto && crypto.randomUUID)
                    ? crypto.randomUUID()
                    : Date.now() + "-" + Math.random().toString(16).slice(2));

                state.added.push({ id, site, type, rec });
            });

            const added = state.added.length - startLength;

            if (added && !saveState()) {
                state.added.length = startLength;   // undo if saving failed
                return { added: 0, skipped, failed: true };
            }

            if (added && typeof logActivity === "function") {
    const names = state.added.slice(startLength).slice(0, 10)
        .map(a => a.rec.name + " (" + a.rec.AccountNumber + ")").join(", ");
    logActivity("BULK ADD " + type, site, added + " accounts",
        names + (added > 10 ? " ..." : ""));
}

            editing = null;
            renderBankBoxes();
            return { added, skipped };

        }
    };

})();