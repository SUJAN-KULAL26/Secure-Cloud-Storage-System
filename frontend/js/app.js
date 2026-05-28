// --- Unified Custom Delete Confirmation Modal Logic ---
let deleteToken = null;
let deleteType = null; // 'file' or 'shared'
function showDeleteModal(tokenOrId, type = 'file') {
    deleteToken = tokenOrId;
    deleteType = type;
    const modal = document.getElementById('deleteModal');
    if (modal) modal.style.display = 'flex';
}
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
        const cancelBtn = document.getElementById('cancelDeleteBtn');
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        if (cancelBtn) {
            cancelBtn.onclick = function() {
                document.getElementById('deleteModal').style.display = 'none';
                deleteToken = null;
                deleteType = null;
            };
        }
        if (confirmBtn) {
            confirmBtn.onclick = function() {
                if (deleteToken) {
                    if (deleteType === 'shared') {
                        deleteSharedFile(deleteToken);
                    } else {
                        deleteFile(deleteToken);
                    }
                    document.getElementById('deleteModal').style.display = 'none';
                    deleteToken = null;
                    deleteType = null;
                }
            };
        }
    });
}
const BASE_URL =
"https://secure-cloud-storage-system.onrender.com/api";
const SESSION_KEYS = {
    token: "token",
    email: "userEmail",
    userId: "userId"
};

const PASSWORD_RULES = [
    {
        id: "ruleLength",
        label: "8-32 characters",
        test: (value) => value.length >= 8 && value.length <= 32
    },
    {
        id: "ruleUppercase",
        label: "At least one uppercase letter",
        test: (value) => /[A-Z]/.test(value)
    },
    {
        id: "ruleLowercase",
        label: "At least one lowercase letter",
        test: (value) => /[a-z]/.test(value)
    },
    {
        id: "ruleNumber",
        label: "At least one number",
        test: (value) => /\d/.test(value)
    },
    {
        id: "ruleSymbol",
        label: "At least one special character",
        test: (value) => /[^A-Za-z0-9]/.test(value)
    }
];

function getStoredSession() {
    return {
        token: localStorage.getItem(SESSION_KEYS.token),
        email: localStorage.getItem(SESSION_KEYS.email),
        userId: localStorage.getItem(SESSION_KEYS.userId)
    };
}

function saveSession(user, token) {
    if (token) {
        localStorage.setItem(SESSION_KEYS.token, token);
    }

    if (user?.email) {
        localStorage.setItem(SESSION_KEYS.email, user.email);
    }

    if (user?.id) {
        localStorage.setItem(SESSION_KEYS.userId, user.id);
    }
}

function clearSession() {
    Object.values(SESSION_KEYS).forEach((key) => localStorage.removeItem(key));
}

function getSessionEmail() {
    return localStorage.getItem(SESSION_KEYS.email) || "";
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function showToast(title, message = "", type = "info") {
    let toast = document.getElementById("appToast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "appToast";
        toast.className = "toast";
        toast.innerHTML = `
            <div class="toast-title"></div>
            <div class="toast-body"></div>
        `;
        document.body.appendChild(toast);
    }

    toast.className = `toast ${type}`;
    toast.querySelector(".toast-title").textContent = title;
    toast.querySelector(".toast-body").textContent = message;
    toast.classList.add("is-visible");

    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => {
        toast.classList.remove("is-visible");
    }, 2800);
}

function setStatus(message, type = "success", elementId = "status") {
    const statusElement = document.getElementById(elementId);

    if (!statusElement) {
        return;
    }

    statusElement.textContent = message;
    statusElement.className = `status-message ${type}`;
}

function passwordChecks(value) {
    return PASSWORD_RULES.map((rule) => ({
        ...rule,
        valid: rule.test(value)
    }));
}

function validatePassword(value) {
    const checks = passwordChecks(value);
    const valid = checks.every((rule) => rule.valid);

    return {
        valid,
        checks,
        message: valid
            ? ""
            : "Password must be 8-32 characters and include uppercase, lowercase, number, and special character."
    };
}

function renderPasswordGuidance(passwordValue = "") {
    const checklist = document.getElementById("passwordChecklist");
    const strengthBar = document.getElementById("passwordStrengthBar");
    const strengthLabel = document.getElementById("passwordStrengthLabel");

    if (!checklist) {
        return;
    }

    const checks = passwordChecks(passwordValue);

    checklist.innerHTML = checks.map((rule) => `
        <li class="${rule.valid ? "is-valid" : ""}">${escapeHtml(rule.label)}</li>
    `).join("");

    if (strengthBar && strengthLabel) {
        const score = checks.filter((rule) => rule.valid).length;
        const strengthMap = [
            { label: "Very weak", width: "12%" },
            { label: "Weak", width: "28%" },
            { label: "Fair", width: "52%" },
            { label: "Strong", width: "76%" },
            { label: "Excellent", width: "100%" }
        ];
        const strength = strengthMap[Math.min(score, strengthMap.length - 1)];

        strengthBar.style.width = strength.width;
        strengthLabel.textContent = passwordValue ? strength.label : "Start typing to see password strength";
    }
}

function bindPasswordGuidance() {
    const passwordField = document.getElementById("password");

    if (!passwordField) {
        return;
    }

    renderPasswordGuidance(passwordField.value);
    passwordField.addEventListener("input", (event) => renderPasswordGuidance(event.target.value));
}

function bindPasswordToggle() {
    document.querySelectorAll("[data-password-toggle]").forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.getAttribute("data-password-toggle");
            const target = document.getElementById(targetId);

            if (!target) {
                return;
            }

            const isPassword = target.type === "password";
            target.type = isPassword ? "text" : "password";
            button.textContent = isPassword ? "Hide" : "Show";
        });
    });
}

function updateSessionBanner() {
    const email = getSessionEmail();
    const label = document.getElementById("sessionEmailLabel");

    if (label && email) {
        label.textContent = email;
    }
}

async function readResponseBody(response) {
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        return await response.json();
    }

    return await response.text();
}

async function loginUser(event) {
    event.preventDefault();

    const email = document.getElementById("email")?.value.trim();
    const password = document.getElementById("password")?.value;
    const signInBtn = document.getElementById("signInBtn");
    const spinner = document.getElementById("signInSpinner");
    const btnText = document.getElementById("signInBtnText");

    if (!email || !password) {
        showToast("Missing fields", "Email and password are required.", "error");
        return;
    }

    // Show spinner and disable button
    if (signInBtn && spinner && btnText) {
        signInBtn.disabled = true;
        spinner.style.display = "flex";
        btnText.style.visibility = "hidden";
    }

    try {
        const response = await fetch(`${BASE_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await readResponseBody(response);

        if (!response.ok) {
            const message = typeof data === "string" ? data : data?.message || "Invalid credentials";
            showToast("Login failed", message, "error");
            setStatus(message, "error");
            return;
        }

        const user = data?.user || data;
        const token = data?.token || "";

        saveSession(user, token);
        showToast("Welcome back", `Signed in as ${user?.email || email}`, "success");
        setStatus("Login successful. Redirecting to dashboard...", "success");
        window.location.href = "dashboard.html";
    } catch (error) {
        console.error(error);
        showToast("Server error", "Unable to log in right now.", "error");
        setStatus("Server error. Please try again.", "error");
    } finally {
        // Hide spinner and enable button
        if (signInBtn && spinner && btnText) {
            signInBtn.disabled = false;
            spinner.style.display = "none";
            btnText.style.visibility = "visible";
        }
    }
}

async function registerUser(event) {
    event.preventDefault();

    const email = document.getElementById("email")?.value.trim();
    const password = document.getElementById("password")?.value;
    const confirmPassword = document.getElementById("confirmPassword")?.value;
    const passwordState = validatePassword(password || "");

    if (!email || !password || !confirmPassword) {
        showToast("Missing fields", "Please complete every field.", "error");
        return;
    }

    if (password !== confirmPassword) {
        showToast("Passwords do not match", "Confirm password must match the password.", "error");
        setStatus("Password and confirm password do not match.", "error");
        return;
    }

    if (!passwordState.valid) {
        showToast("Password too weak", passwordState.message, "error");
        setStatus(passwordState.message, "error");
        renderPasswordGuidance(password || "");
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await readResponseBody(response);

        if (!response.ok) {
            const message = typeof data === "string" ? data : data?.message || "Registration failed";
            showToast("Registration failed", message, "error");
            setStatus(message, "error");
            return;
        }

        const user = data?.user || data;
        showToast("Registration successful", `Account created for ${user?.email || email}.`, "success");
        setStatus("Account created successfully. Redirecting to login...", "success");
        event.target.reset();
        renderPasswordGuidance("");
        window.location.href = "login.html";
    } catch (error) {
        console.error(error);
        showToast("Server error", "Unable to register right now.", "error");
        setStatus("Server error. Please try again.", "error");
    }
}

function renderFileTable(files, tableBody, options = {}) {
    const { showPath = true, allowDelete = true, showId = true } = options;

    if (!tableBody) {
        return;
    }

    if (!files || files.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="${showPath ? (showId ? 5 : 4) : (showId ? 4 : 3)}">
                    <div class="empty-state">
                        <strong>No files found yet.</strong>
                        <div style="margin-top:8px;">Upload your first file to see it appear here.</div>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = files.map((file) => {
        const safeName = escapeHtml(file.fileName);
        const safeOwner = escapeHtml(file.ownerEmail || file.owner || "You");
        const safePath = escapeHtml(file.filePath || "-");
        const buttons = [
            `<button class="action-btn download-btn" data-id="${file.id}">Download</button>`,
            `<button class="action-btn encrypted-btn" data-id="${file.id}">Encrypted</button>`,
            `<button class="action-btn share-btn">Share</button>`
        ];
        if (allowDelete) {
            buttons.push(`<button class="action-btn delete delete-btn" data-id="${file.id}">Delete</button>`);
        }
        return `
            <tr>
                ${showId ? `<td>${escapeHtml(file.id)}</td>` : ""}
                <td>${safeName}</td>
                <td>${safeOwner}</td>
                ${showPath ? `<td class="muted">${safePath}</td>` : ""}
                <td>
                    <div class="button-row">${buttons.join("")}</div>
                </td>
            </tr>
        `;
    }).join("");
    // ADD HERE
    document.querySelectorAll(".download-btn").forEach(button => {
        button.addEventListener("click", () => {
            downloadFile(button.dataset.id);
        });
    });
    document.querySelectorAll(".delete-btn").forEach(button => {
        button.addEventListener("click", () => {
            showDeleteModal(button.dataset.id, 'file');
        });
    });
    document.querySelectorAll(".share-btn").forEach(button => {
        button.addEventListener("click", () => {
            window.location.href = "share.html";
        });
    });
    document.querySelectorAll(".encrypted-btn").forEach(button => {
        button.addEventListener("click", async () => {
            try {
                const response = await fetch(
                    `${BASE_URL}/encrypted/${button.dataset.id}`
                );
                if (!response.ok) {
                    throw new Error("Failed endpoint");
                }
                const base64 = await response.text();
                createEncryptedModal();
                const modal = document.getElementById("encryptedModal");
                const textArea = document.getElementById("encryptedText");
                if (!textArea) {
                    throw new Error("Textarea not found");
                }
                textArea.value = base64;
                modal.style.display = "flex";
            } catch (error) {
                console.error(error);
                alert("Failed to load encrypted file.");
            }
        });
    });
}

async function loadFiles() {
    const email = getSessionEmail();
    const tableBody = document.getElementById("fileTableBody") || document.getElementById("uploadedFilesBody") || document.querySelector("tbody");
    const fileCountLabel = document.getElementById("fileCount");
    const sharedCountLabel = document.getElementById("sharedCount");

    if (!email) {
        window.location.href = "login.html";
        return;
    }

    try {
            const response = await fetch(`${BASE_URL}/files?email=${encodeURIComponent(email)}`);
        const files = await response.json();

        renderFileTable(files, tableBody, { showPath: false, allowDelete: true, showId: true });

        if (fileCountLabel) {
            fileCountLabel.textContent = files.length;
        }

        if (sharedCountLabel && sharedCountLabel.dataset.role === "shared") {
            sharedCountLabel.textContent = files.length;
        }
    } catch (error) {
        console.error(error);
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="4">
                        <div class="empty-state">Failed to load files. Please refresh the page.</div>
                    </td>
                </tr>
            `;
        }
        showToast("Loading error", "Failed to load files from the server.", "error");
    }
}

async function loadSharedFiles() {
    const email = getSessionEmail();
    const tableBody = document.getElementById("accessTable");

    if (!email || !tableBody) {
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/shared-files?email=${encodeURIComponent(email)}`);
        const sharedFiles = await response.json();

        if (!sharedFiles.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        <div class="empty-state">No shared files found for this account.</div>
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = sharedFiles.map((file) => `
            <tr>
                <td>${escapeHtml(file.fileName)}</td>
                <td>${escapeHtml(file.ownerEmail)}</td>
                <td>
                    <div class="button-row">
                       <button class="action-btn open-link-btn"
        data-link="${encodeURIComponent(file.shareLink || "")}">
    Download
</button>

<button class="action-btn btn-danger delete-btn"
        data-token="${file.publicToken}">
    Delete
</button>
                    </div>
                </td>
            </tr>
        `).join("");
        document.querySelectorAll(".open-link-btn").forEach(button => {
    button.addEventListener("click", () => {
        openSharedFileLink(button.dataset.link);
    });
});

document.querySelectorAll(".delete-btn").forEach(button => {
    button.addEventListener("click", () => {
        showDeleteModal(button.dataset.token, 'shared');
    });
});
    // Delete shared file by token (used by modal)
    async function deleteSharedFile(token) {
        const email = getSessionEmail();
        if (!email) {
            showToast("Not signed in", "Please login again.", "error");
            return;
        }
        try {
            const response = await fetch(
                `${BASE_URL}/share/${token}`,
                {
                    method: "DELETE"
                }
            );
            const message = await response.text();
            if (!response.ok) {
                throw new Error(message || "Delete failed");
            }
            showToast("File deleted", "The shared file was deleted successfully.", "success");
            loadSharedFiles();
        } catch (error) {
            console.error(error);
            showToast(
                "Delete failed",
                error.message || "Unable to delete shared file.",
                "error"
            );
        }
    }
    } catch (error) {
        console.error(error);
        tableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    <div class="empty-state">Unable to load shared files.</div>
                </td>
            </tr>
        `;
    }
}

function formatAlertTime(isoValue) {
    if (!isoValue) {
        return "Unknown time";
    }

    const parsed = new Date(isoValue);
    if (Number.isNaN(parsed.getTime())) {
        return "Unknown time";
    }

    return parsed.toLocaleString();
}

async function loadOwnerAlerts() {
    const email = getSessionEmail();
    const alertsContainer = document.getElementById("ownerAlertsList");
    const alertCountLabel = document.getElementById("alertCount");

    if (!email || !alertsContainer) {
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/alerts?email=${encodeURIComponent(email)}`);
        const payload = await readResponseBody(response);

        if (!response.ok) {
            throw new Error(typeof payload === "string" ? payload : payload?.message || "Unable to load alerts");
        }


        const alerts = Array.isArray(payload) ? payload : [];
        const suspiciousAlerts = alerts.filter((alert) =>
            alert?.action === "RECIPIENT_SUSPICIOUS" ||
            alert?.action === "RECIPIENT_EXCEEDED_DOWNLOAD_LIMIT" ||
            alert?.action === "RECIPIENT_EXCEEDED_TIME_LIMIT"
        );

        if (alertCountLabel) {
            alertCountLabel.textContent = String(suspiciousAlerts.length);
        }

        if (!suspiciousAlerts.length) {
            alertsContainer.innerHTML = `
                <div class="empty-state">No suspicious recipient activity has been detected yet.</div>
            `;
            return;
        }

        alertsContainer.innerHTML = suspiciousAlerts.map((alert) => {
            const details = escapeHtml(alert.details || "Suspicious activity detected.");
            const occurredAt = escapeHtml(formatAlertTime(alert.createdAt));
            let title = "Recipient flagged as suspicious";
            if (alert.action === "RECIPIENT_EXCEEDED_DOWNLOAD_LIMIT") {
                title = "Recipient exceeded download limit";
            } else if (alert.action === "RECIPIENT_EXCEEDED_TIME_LIMIT") {
                title = "Recipient exceeded time limit";
            }
            return `
                <article class="alert-item warning">
                    <div class="alert-item-head">
                        <strong>${title}</strong>
                        <span>${occurredAt}</span>
                    </div>
                    <p>${details}</p>
                </article>
            `;
        }).join("");
    } catch (error) {
        console.error(error);
        if (alertCountLabel) {
            alertCountLabel.textContent = "0";
        }

        alertsContainer.innerHTML = `
            <div class="empty-state">Unable to load security alerts right now.</div>
        `;
    }
}

function openSharedFileLink(encodedLink) {
    const link = decodeURIComponent(encodedLink || "");
    if (!link) {
        showToast("Missing link", "No share link is available for this file.", "error");
        return;
    }

    window.open(link, "_blank", "noopener,noreferrer");
}

async function copySharedFileLink(encodedLink) {
    const link = decodeURIComponent(encodedLink || "");
    if (!link) {
        showToast("Missing link", "No share link is available for this file.", "error");
        return;
    }

    try {
        await navigator.clipboard.writeText(link);
        showToast("Link copied", "Shared file link copied to clipboard.", "success");
    } catch (error) {
        console.error(error);
        showToast("Copy failed", "Could not copy shared file link.", "error");
    }
}

async function uploadSelectedFile() {
    const fileInput = document.getElementById("fileInput");
    const file = fileInput?.files?.[0];

    if (!file) {
        showToast("Choose a file", "Select a file before uploading.", "error");
        setStatus("Select a file before uploading.", "error");
        return;
    }

    await uploadFile(file);
}

async function uploadFile(file) {
    const email = getSessionEmail();

    if (!email) {
        window.location.href = "login.html";
        return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("email", email);

    try {
        setStatus("Uploading file...", "success");
        const response = await fetch(`${BASE_URL}/upload`, {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const message = await readResponseBody(response);
            const errorMessage = typeof message === "string" ? message : message?.message || "Upload failed";
            throw new Error(errorMessage);
        }

        showToast("Upload complete", `${file.name} has been uploaded successfully.`, "success");
        setStatus("File uploaded successfully. Redirecting to dashboard...", "success");
        window.location.href = "dashboard.html";
    } catch (error) {
        console.error(error);
        showToast("Upload failed", error.message || "Unable to upload file.", "error");
        setStatus(error.message || "Unable to upload file.", "error");
    }
}

async function shareFile() {
    const fileId = document.getElementById("fileId")?.value.trim();
    const email = document.getElementById("shareEmail")?.value.trim();
    const permission = document.getElementById("permission")?.value;
    const maxDownloadsRaw = document.getElementById("maxDownloads")?.value.trim();
    const expiresAtRaw = document.getElementById("expiresAt")?.value;

    if (!fileId || !email) {
        showToast("Missing data", "File ID and recipient email are required.", "error");
        setStatus("File ID and recipient email are required.", "error");
        return;
    }

    let maxDownloads = "";
    if (maxDownloadsRaw) {
        const parsedMax = Number(maxDownloadsRaw);
        if (!Number.isInteger(parsedMax) || parsedMax < 1) {
            showToast("Invalid limit", "Max downloads must be a whole number starting from 1.", "error");
            setStatus("Max downloads must be a whole number starting from 1.", "error");
            return;
        }

        maxDownloads = String(parsedMax);
    }

    let expiresAtIso = "";
    if (expiresAtRaw) {
        const parsedDate = new Date(expiresAtRaw);
        if (Number.isNaN(parsedDate.getTime())) {
            showToast("Invalid time", "Please provide a valid expiry date/time.", "error");
            setStatus("Please provide a valid expiry date/time.", "error");
            return;
        }

        if (parsedDate.getTime() <= Date.now()) {
            showToast("Invalid time", "Expiry time must be in the future.", "error");
            setStatus("Expiry time must be in the future.", "error");
            return;
        }

        expiresAtIso = parsedDate.toISOString();
    }

    try {
        const params = new URLSearchParams();
        params.set("fileId", fileId);
        params.set("email", email);
        params.set("permission", permission);

        if (maxDownloads) {
            params.set("maxDownloads", maxDownloads);
        }

        if (expiresAtIso) {
            params.set("expiresAt", expiresAtIso);
        }

        const response = await fetch(`${BASE_URL}/share?${params.toString()}`, {
            method: "POST"
        });

        const message = await readResponseBody(response);

        if (!response.ok) {
            const errorMessage = typeof message === "string" ? message : message?.message || "Unable to share file";
            throw new Error(errorMessage);
        }

        // Always show simple 'Share saved' message

        showToast("Share saved", "the share link is ready to copy.", "success");
        setStatus("Share saved.", "success");
    } catch (error) {
        console.error(error);
        showToast("Share failed", error.message || "Unable to share file.", "error");
        setStatus(error.message || "Unable to share file.", "error");
    }
}

function downloadFile(fileId) {
    // Get the logged-in user's email
    const email = getSessionEmail();
    if (!email) {
        showToast("Not signed in", "You must be signed in to download your files.", "error");
        return;
    }

    // Use fetch to send X-User-Email header and trigger download
    fetch(`${BASE_URL}/download/${fileId}`, {
        method: "GET",
        headers: {
            "X-User-Email": email
        }
    })
    .then(async response => {
        if (!response.ok) {
            const text = await response.text();
            showToast("Download failed", text || `Error: ${response.status}`, "error");
            return;
        }
        const blob = await response.blob();
        // Try to get filename from Content-Disposition header
        let filename = `downloaded-file-${fileId}`;
        const disposition = response.headers.get("Content-Disposition");
        if (disposition && disposition.includes("filename=")) {
            filename = disposition.split("filename=")[1].replace(/['\"]/g, "").trim();
        }
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }, 100);
    })
    .catch(err => {
        showToast("Download failed", err.message || "Unknown error", "error");
    });
}
async function deleteFile(fileId) {


    const email = getSessionEmail();
    if (!email) {
        showToast("Not signed in", "Please login again.", "error");
        return;
    }

    try {

        const response = await fetch(
            `${BASE_URL}/file/${fileId}`,
            {
                method: "DELETE"
            }
        );

        const message = await response.text();

        if (!response.ok) {
            throw new Error(message || "Delete failed");
        }

        showToast("File deleted", "The file was deleted successfully.", "success");

        loadFiles();

    } catch (error) {

        console.error(error);

        showToast(
            "Delete failed",
            error.message || "Unable to delete file.",
            "error"
        );
    }
}
function revokeAccess(button) {
    const row = button?.closest("tr");

    if (row) {
        row.remove();
    }

    showToast("Access revoked", "The selected sharing entry has been removed.", "success");
}

function logout() {
    clearSession();
    showToast("Signed out", "You have been logged out.", "success");
    window.location.href = "login.html";
}

function goDashboard() {
    window.location.href = "dashboard.html";
}

function goUpload() {
    window.location.href = "upload.html";
}

function goShare() {
    window.location.href = "share.html";
}

function initAuthPages() {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    if (loginForm) {
        loginForm.addEventListener("submit", loginUser);
    }

    if (registerForm) {
        registerForm.addEventListener("submit", registerUser);
        bindPasswordGuidance();
    }

    bindPasswordToggle();
}

async function populateFilePicker() {
    const email = getSessionEmail();
    const filePicker = document.getElementById("filePicker");
    const fileIdInput = document.getElementById("fileId");
    if (!filePicker || !fileIdInput || !email) return;

    try {
        const response = await fetch(`${BASE_URL}/files?email=${encodeURIComponent(email)}`);
        const files = await response.json();
        if (!files.length) {
            filePicker.innerHTML = '<option value="">No files found</option>';
            fileIdInput.value = "";
            return;
        }
        filePicker.innerHTML = files.map(file => `<option value="${escapeHtml(file.id)}">${escapeHtml(file.fileName)}</option>`).join("");
        // Set initial value
        fileIdInput.value = files[0]?.id || "";
        filePicker.addEventListener("change", function() {
            fileIdInput.value = this.value;
        });
    } catch (e) {
        filePicker.innerHTML = '<option value="">Failed to load files</option>';
        fileIdInput.value = "";
    }
}

function initAppPage() {

    // Share form submit handler for CSP compliance
    const shareForm = document.getElementById("shareForm");
    if (shareForm) {
        shareForm.addEventListener("submit", function(event) {
            event.preventDefault();
            shareFile();
        });
    }


    // Navbar and page button event listeners (declare each only once)
    const dashboardBtn = document.getElementById("dashboardBtn");
    if (dashboardBtn) dashboardBtn.addEventListener("click", goDashboard);

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);

    const backDashboardBtn = document.getElementById("backDashboardBtn");
    if (backDashboardBtn) backDashboardBtn.addEventListener("click", goDashboard);

    const uploadBtn = document.getElementById("uploadBtn");
    if (uploadBtn) uploadBtn.addEventListener("click", goUpload);

    const shareBtn = document.getElementById("shareBtn");
    if (shareBtn) shareBtn.addEventListener("click", goShare);

    // Header buttons (unique IDs)
    const uploadBtnHeader = document.getElementById("uploadBtnHeader");
    if (uploadBtnHeader) uploadBtnHeader.addEventListener("click", goUpload);

    const shareBtnHeader = document.getElementById("shareBtnHeader");
    if (shareBtnHeader) shareBtnHeader.addEventListener("click", goShare);

    if (document.getElementById("fileTableBody") || document.getElementById("uploadedFilesBody")) {
        loadFiles();
    }

    if (document.getElementById("accessTable")) {
        loadSharedFiles();
    }

    if (document.getElementById("ownerAlertsList")) {
        loadOwnerAlerts();
        window.setInterval(loadOwnerAlerts, 15000);
    }

    // Populate file picker on share page
    if (document.getElementById("filePicker") && document.getElementById("fileId")) {
        populateFilePicker();
    }

    const uploadButton = document.getElementById("uploadButton");
    if (uploadButton) {
        uploadButton.addEventListener("click", uploadSelectedFile);
    }
}

function initLandingPage() {
    // Landing page only needs shared shell styling.
}

function initApp() {
    initAuthPages();
    initAppPage();
    initLandingPage();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}

// Modal creation for viewing encrypted file
function createEncryptedModal() {

    const modal = document.getElementById("encryptedModal");
    const closeBtn = document.getElementById("closeEncryptedModal");
    if (modal && closeBtn) {
        // Always attach the close event handler (in case it was not attached yet)
        closeBtn.onclick = () => {
            modal.style.display = "none";
        };
        // Optional: clicking outside modal closes it
        window.onclick = (event) => {
            if (event.target === modal) {
                modal.style.display = "none";
            }
        };
        modal.style.display = "flex";
    }

    return modal;
}

// Add View Encrypted button to file table
function addViewEncryptedButton(row, file) {
    const btn = document.createElement('button');
    btn.textContent = 'View Encrypted';
    btn.className = 'view-encrypted-btn';
    btn.onclick = function() {
fetch(`${BASE_URL}/encrypted/${file.id}`)
            .then(res => res.text())
            .then(base64 => {
                createEncryptedModal();
                document.getElementById('encryptedBase64Text').value = base64;
                document.getElementById('encryptedModal').style.display = 'flex';
            });
    };
    row.appendChild(btn);
}

async function deleteSharedFile(encodedLink) {

    // Confirmation is now handled by the custom modal, not native confirm().

    try {

        const shareLink = decodeURIComponent(encodedLink || "");

        const token = shareLink.substring(
            shareLink.lastIndexOf("/") + 1
        );

        console.log("DELETE TOKEN:", token);

        const response = await fetch(
            `${BASE_URL}/share/${token}`,
            {
                method: "DELETE"
            }
        );

        const message = await response.text();

        if (!response.ok) {
            throw new Error(message || "Delete failed");
        }

        showToast(
            "Deleted",
            "Shared file removed successfully.",
            "success"
        );

        loadSharedFiles();

    } catch (error) {

        console.error(error);

        showToast(
            "Delete failed",
            error.message || "Unable to delete shared file.",
            "error"
        );
    }
}