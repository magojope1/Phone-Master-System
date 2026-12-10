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
                deleted: Array.isArray(s.deleted) ? s.deleted : []
            };
        } catch (error) {
            return { edits: {}, deleted: [] };
        }
    }

    let state = loadState();

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
        return (seeded[site + "|" + type] || [])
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
        .bank-box tr.is-inactive td { opacity: .55; }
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

    // ---------- actions ----------
    function saveEdit(id, row) {
        const updated = {};
        row.querySelectorAll("input.bank-edit-input").forEach(input => {
            updated[input.dataset.field] = input.value.trim();
        });
        updated.name = (updated.name || "").toUpperCase();
        updated.Banksite = (updated.Banksite || "").toUpperCase();

        if (!updated.name || !updated.AccountNumber) {
            alert("Account name and account number are required.");
            return;
        }

        const backup = state.edits[id];
        state.edits[id] = updated;
        if (!saveState()) {
            if (backup === undefined) delete state.edits[id]; else state.edits[id] = backup;
            return;
        }
        editing = null;
        renderBankBoxes();
    }

    function deleteAccount(id) {
        if (!confirm("Are you sure you want to delete this account?")) return;
        state.deleted.push(id);
        if (!saveState()) { state.deleted.pop(); return; }
        if (editing && editing.id === id) editing = null;
        renderBankBoxes();
    }

    // ---------- render ----------
    function renderType(site, type, search) {
        const body = document.getElementById("bankBody" + type);
        const countEl = document.getElementById("bankCount" + type);
        const all = currentRows(site, type);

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
    }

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
})();