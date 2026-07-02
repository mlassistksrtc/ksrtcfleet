// ==================== USER MANAGEMENT MODULE WITH WORKSHOP INCHARGE AND DEPOT MAPPING ====================

// Workshop Incharge mapping
const WORKSHOP_INCHARGE_MAPPING = {
    "CWS": { workshop: "Central Works", depot: "CWS" },
    "RWM": { workshop: "Regional Workshop Mavelikkara", depot: "RWM" },
    "RWA": { workshop: "Regional Workshop Aluva", depot: "RWA" },
    "RWE": { workshop: "Regional Workshop Edappal", depot: "RWE" },
    "RWK": { workshop: "Regional Workshop Kozhikkode", depot: "RWK" }
};

// Default users with proper depot/workshop mapping
const USER_MANAGER_DEFAULT_USERS = [
    { id: 1, username: "admin", password: "admin123", fullName: "Administrator", email: "admin@keralartc.com", role: "admin", status: "active", depot: null, workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 2, username: "supervisor", password: "super123", fullName: "Supervisor", email: "supervisor@keralartc.com", role: "supervisor", status: "active", depot: null, workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 3, username: "CWS", password: "cws123", fullName: "Central Works Incharge", email: "cws@keralartc.com", role: "workshopincharge", status: "active", depot: "CWS", workshop: "Central Works", createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 4, username: "RWM", password: "rwm123", fullName: "Regional Workshop Mavelikkara Incharge", email: "rwm@keralartc.com", role: "workshopincharge", status: "active", depot: "RWM", workshop: "Regional Workshop Mavelikkara", createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 5, username: "RWA", password: "rwa123", fullName: "Regional Workshop Aluva Incharge", email: "rwa@keralartc.com", role: "workshopincharge", status: "active", depot: "RWA", workshop: "Regional Workshop Aluva", createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 6, username: "RWE", password: "rwe123", fullName: "Regional Workshop Edappal Incharge", email: "rwe@keralartc.com", role: "workshopincharge", status: "active", depot: "RWE", workshop: "Regional Workshop Edappal", createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 7, username: "RWK", password: "rwk123", fullName: "Regional Workshop Kozhikkode Incharge", email: "rwk@keralartc.com", role: "workshopincharge", status: "active", depot: "RWK", workshop: "Regional Workshop Kozhikkode", createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 8, username: "KKD", password: "kkd123", fullName: "Kozhikkode Depot Operator", email: "kkd@keralartc.com", role: "operator", status: "active", depot: "KKD", workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 9, username: "TVM", password: "tvm123", fullName: "Thiruvananthapuram Depot Operator", email: "tvm@keralartc.com", role: "operator", status: "active", depot: "TVM", workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 10, username: "EKM", password: "ekm123", fullName: "Ernakulam Depot Operator", email: "ekm@keralartc.com", role: "operator", status: "active", depot: "EKM", workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 11, username: "KLM", password: "klm123", fullName: "Kollam Depot Operator", email: "klm@keralartc.com", role: "operator", status: "active", depot: "KLM", workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null },
    { id: 12, username: "PTA", password: "pta123", fullName: "Pathanamthitta Depot Operator", email: "pta@keralartc.com", role: "operator", status: "active", depot: "PTA", workshop: null, createdDate: new Date().toLocaleString(), lastLogin: null }
];

let userManagerUserList = [];
let userManagerCurrentPage = 1;
const userManagerRowsPerPage = 10;
let userManagerOriginalList = [];

// Helper function to escape HTML
function userManagerEscapeHtml(text) {
    if (!text) return "";
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Format date to DD/MM/YYYY
function userManagerFormatDate(dateStr) {
    if (!dateStr) return "-";
    try {
        var d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            var day = d.getDate().toString().padStart(2, '0');
            var month = (d.getMonth() + 1).toString().padStart(2, '0');
            var year = d.getFullYear();
            return day + '/' + month + '/' + year;
        }
        return dateStr;
    } catch(e) {
        return dateStr;
    }
}

// Format datetime
function userManagerFormatDateTime(dateStr) {
    if (!dateStr) return "-";
    try {
        var d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
            var day = d.getDate().toString().padStart(2, '0');
            var month = (d.getMonth() + 1).toString().padStart(2, '0');
            var year = d.getFullYear();
            var hours = d.getHours().toString().padStart(2, '0');
            var minutes = d.getMinutes().toString().padStart(2, '0');
            return day + '/' + month + '/' + year + ' ' + hours + ':' + minutes;
        }
        return dateStr;
    } catch(e) {
        return dateStr;
    }
}

// Initialize user storage
function userManagerInitializeStorage() {
    let users = localStorage.getItem("rtcFleetUsers");
    
    if (!users) {
        console.log("No users found, creating default users with Workshop Incharge and Depot mapping...");
        localStorage.setItem("rtcFleetUsers", JSON.stringify(USER_MANAGER_DEFAULT_USERS));
        return USER_MANAGER_DEFAULT_USERS;
    }
    
    try {
        let parsedUsers = JSON.parse(users);
        if (!Array.isArray(parsedUsers) || parsedUsers.length === 0) {
            localStorage.setItem("rtcFleetUsers", JSON.stringify(USER_MANAGER_DEFAULT_USERS));
            return USER_MANAGER_DEFAULT_USERS;
        }
        
        // Ensure admin exists and is active
        const adminExists = parsedUsers.some(u => u.username === "admin");
        if (!adminExists) {
            parsedUsers.unshift(USER_MANAGER_DEFAULT_USERS[0]);
            localStorage.setItem("rtcFleetUsers", JSON.stringify(parsedUsers));
            return parsedUsers;
        }
        
        // Ensure workshop incharge users exist
        for (const [username, data] of Object.entries(WORKSHOP_INCHARGE_MAPPING)) {
            const exists = parsedUsers.some(u => u.username === username);
            if (!exists) {
                const newUser = {
                    id: Date.now(),
                    username: username,
                    password: username.toLowerCase() + "123",
                    fullName: data.workshop + " Incharge",
                    email: username.toLowerCase() + "@keralartc.com",
                    role: "workshopincharge",
                    status: "active",
                    depot: username,
                    workshop: data.workshop,
                    createdDate: new Date().toLocaleString(),
                    lastLogin: null
                };
                parsedUsers.push(newUser);
                console.log(`Added workshop incharge: ${username}`);
            }
        }
        
        const adminUser = parsedUsers.find(u => u.username === "admin");
        if (adminUser && adminUser.status !== "active") {
            adminUser.status = "active";
        }
        
        localStorage.setItem("rtcFleetUsers", JSON.stringify(parsedUsers));
        console.log("Users loaded successfully. Total:", parsedUsers.length);
        return parsedUsers;
    } catch(e) {
        console.error("Error parsing users:", e);
        localStorage.setItem("rtcFleetUsers", JSON.stringify(USER_MANAGER_DEFAULT_USERS));
        return USER_MANAGER_DEFAULT_USERS;
    }
}

// Load users from localStorage
function userManagerLoadUserList() {
    const stored = localStorage.getItem("rtcFleetUsers");
    if (stored) {
        try {
            userManagerUserList = JSON.parse(stored);
            console.log("Loaded users from storage:", userManagerUserList.length);
            return;
        } catch(e) {
            console.error("Error parsing users:", e);
            userManagerUserList = [];
        }
    }
    
    userManagerUserList = userManagerInitializeStorage();
    console.log("Users initialized:", userManagerUserList.length);
}

// Save users to localStorage
function userManagerSaveUserList() {
    localStorage.setItem("rtcFleetUsers", JSON.stringify(userManagerUserList));
    console.log("Users saved to storage. Total:", userManagerUserList.length);
}

// Get role color
function userManagerGetRoleColor(role) {
    switch(role) {
        case 'admin': return '#dc2626';
        case 'supervisor': return '#e67e22';
        case 'workshopincharge': return '#8b5cf6';
        case 'operator': return '#3498db';
        case 'viewer': return '#6b7280';
        default: return '#6b7280';
    }
}

// Get role display name
function userManagerGetRoleDisplayName(role) {
    switch(role) {
        case 'admin': return 'Admin';
        case 'supervisor': return 'Supervisor';
        case 'workshopincharge': return 'Workshop Incharge';
        case 'operator': return 'Operator';
        case 'viewer': return 'Viewer';
        default: return role;
    }
}

// Get role badge HTML
function userManagerGetRoleBadge(role) {
    const colors = {
        admin: '#dc2626',
        supervisor: '#e67e22',
        workshopincharge: '#8b5cf6',
        operator: '#3498db',
        viewer: '#6b7280'
    };
    const names = {
        admin: 'Admin',
        supervisor: 'Supervisor',
        workshopincharge: 'Workshop Incharge',
        operator: 'Operator',
        viewer: 'Viewer'
    };
    return `<span style="background: ${colors[role] || '#6b7280'}; padding: 4px 10px; border-radius: 20px; font-size: 0.7rem; color: white; display: inline-block;">${names[role] || role}</span>`;
}

// Update pagination info
function userManagerUpdatePagination() {
    const totalPages = Math.ceil(userManagerUserList.length / userManagerRowsPerPage);
    const start = (userManagerCurrentPage - 1) * userManagerRowsPerPage + 1;
    const end = Math.min(userManagerCurrentPage * userManagerRowsPerPage, userManagerUserList.length);
    
    const startSpan = document.getElementById("userPageStart");
    const endSpan = document.getElementById("userPageEnd");
    const totalSpan = document.getElementById("userTotalCount");
    const infoSpan = document.getElementById("userPageInfo");
    const prevBtn = document.getElementById("userPrevPageBtn");
    const nextBtn = document.getElementById("userNextPageBtn");
    
    if (startSpan) startSpan.innerText = userManagerUserList.length > 0 ? start : 0;
    if (endSpan) endSpan.innerText = end;
    if (totalSpan) totalSpan.innerText = userManagerUserList.length;
    if (infoSpan) infoSpan.innerText = "Page " + userManagerCurrentPage + " of " + (totalPages || 1);
    if (prevBtn) prevBtn.disabled = userManagerCurrentPage === 1;
    if (nextBtn) nextBtn.disabled = userManagerCurrentPage >= totalPages;
}

// Render users table
function userManagerRenderTable() {
    const tbody = document.getElementById("usersTableBody");
    if (!tbody) {
        console.warn("usersTableBody not found!");
        return;
    }
    
    if (userManagerUserList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;">No users found. Click "Add New User" to get started. </div> ';

        return;
    }
    
    const start = (userManagerCurrentPage - 1) * userManagerRowsPerPage;
    const end = Math.min(start + userManagerRowsPerPage, userManagerUserList.length);
    const pageUsers = userManagerUserList.slice(start, end);
    
    tbody.innerHTML = "";
    for (let i = 0; i < pageUsers.length; i++) {
        const user = pageUsers[i];
        const row = tbody.insertRow();
        const serialNo = start + i + 1;
        
        row.insertCell(0).innerText = serialNo;
        row.insertCell(1).innerText = user.username || "-";
        row.insertCell(2).innerText = user.fullName || "-";
        row.insertCell(3).innerHTML = userManagerGetRoleBadge(user.role);
        row.insertCell(4).innerText = user.depot || "-";
        row.insertCell(5).innerText = user.workshop || "-";
        row.insertCell(6).innerHTML = '<span style="background: ' + (user.status === 'active' ? '#10b981' : '#9ca3af') + '; padding: 4px 10px; border-radius: 20px; font-size: 0.7rem; color: white; display: inline-block;">' + (user.status === 'active' ? 'Active' : 'Inactive') + '</span>';
        row.insertCell(7).innerText = userManagerFormatDate(user.createdDate);
        row.insertCell(8).innerText = user.lastLogin ? userManagerFormatDateTime(user.lastLogin) : "Never";
        
        // Actions cell
        const actionsCell = row.insertCell(9);
        actionsCell.innerHTML = `
            <button class="user-action-btn edit-user-btn" data-id="${user.id}" style="background: none; border: none; color: #3498db; cursor: pointer; margin: 0 5px; font-size: 1rem;" title="Edit User">
                <i class="fas fa-edit"></i>
            </button>
            <button class="user-action-btn reset-password-btn" data-id="${user.id}" style="background: none; border: none; color: #e67e22; cursor: pointer; margin: 0 5px; font-size: 1rem;" title="Reset Password">
                <i class="fas fa-key"></i>
            </button>
        `;
        
        if (user.username !== 'admin') {
            if (user.status === 'active') {
                actionsCell.innerHTML += `<button class="user-action-btn deactivate-user-btn" data-id="${user.id}" style="background: none; border: none; color: #dc2626; cursor: pointer; margin: 0 5px; font-size: 1rem;" title="Deactivate User"><i class="fas fa-user-slash"></i></button>`;
            } else {
                actionsCell.innerHTML += `<button class="user-action-btn activate-user-btn" data-id="${user.id}" style="background: none; border: none; color: #10b981; cursor: pointer; margin: 0 5px; font-size: 1rem;" title="Activate User"><i class="fas fa-user-check"></i></button>`;
            }
        } else {
            actionsCell.innerHTML += '<span style="color: #94a3b8;"><i class="fas fa-lock" title="Admin cannot be modified"></i></span>';
        }
    }
    
    // Attach event listeners to dynamic buttons
    document.querySelectorAll('.edit-user-btn').forEach(btn => {
        btn.addEventListener('click', () => userManagerEditUser(parseInt(btn.getAttribute('data-id'))));
    });
    document.querySelectorAll('.reset-password-btn').forEach(btn => {
        btn.addEventListener('click', () => userManagerResetPassword(parseInt(btn.getAttribute('data-id'))));
    });
    document.querySelectorAll('.deactivate-user-btn').forEach(btn => {
        btn.addEventListener('click', () => userManagerDeactivateUser(parseInt(btn.getAttribute('data-id'))));
    });
    document.querySelectorAll('.activate-user-btn').forEach(btn => {
        btn.addEventListener('click', () => userManagerActivateUser(parseInt(btn.getAttribute('data-id'))));
    });
    
    userManagerUpdatePagination();
}

// Search users
function userManagerSearchUsers() {
    const searchInput = document.getElementById("userSearchInput");
    if (!searchInput) return;
    
    const searchTerm = searchInput.value.toLowerCase().trim();
    
    if (searchTerm === "") {
        userManagerLoadUserList();
        userManagerOriginalList = [];
        userManagerCurrentPage = 1;
        userManagerRenderTable();
        return;
    }
    
    const filtered = userManagerUserList.filter(function(u) {
        return (u.username && u.username.toLowerCase().includes(searchTerm)) || 
            (u.fullName && u.fullName.toLowerCase().includes(searchTerm)) ||
            (u.role && u.role.toLowerCase().includes(searchTerm)) ||
            (u.depot && u.depot.toLowerCase().includes(searchTerm)) ||
            (u.workshop && u.workshop.toLowerCase().includes(searchTerm)) ||
            (u.email && u.email.toLowerCase().includes(searchTerm));
    });
    
    if (filtered.length > 0) {
        userManagerOriginalList = [...userManagerUserList];
        userManagerUserList = filtered;
    } else {
        userManagerUserList = [];
    }
    userManagerCurrentPage = 1;
    userManagerRenderTable();
}

// Add new user
function userManagerAddNewUser() {
    console.log("addNewUser called");
    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value;
    const fullName = document.getElementById("newFullName").value.trim();
    const email = document.getElementById("newEmail").value.trim();
    const role = document.getElementById("newRole").value;
    const depot = document.getElementById("newDepotField")?.value || username;
    const workshop = document.getElementById("newWorkshopField")?.value || "";
    
    if (!username) {
        alert("Username is required!");
        return;
    }
    
    if (!password) {
        alert("Password is required!");
        return;
    }
    
    if (password.length < 4) {
        alert("Password must be at least 4 characters!");
        return;
    }
    
    const exists = userManagerUserList.some(u => u.username.toLowerCase() === username.toLowerCase());
    if (exists) {
        alert("Username already exists! Please choose a different username.");
        return;
    }
    
    const maxId = userManagerUserList.length > 0 ? Math.max(...userManagerUserList.map(u => u.id)) : 0;
    const newId = maxId + 1;
    
    const newUser = {
        id: newId,
        username: username,
        password: password,
        fullName: fullName || "",
        email: email || "",
        role: role,
        status: "active",
        depot: (role === 'operator' || role === 'workshopincharge') ? (depot || username) : null,
        workshop: (role === 'workshopincharge') ? (WORKSHOP_INCHARGE_MAPPING[username]?.workshop || workshop) : null,
        createdDate: new Date().toLocaleString(),
        lastLogin: null
    };
    
    userManagerUserList.push(newUser);
    userManagerSaveUserList();
    
    console.log("New user added:", newUser);
    
    const modal = document.getElementById("addUserModal");
    if (modal) modal.classList.add("hide");
    
    const formFields = ["newUsername", "newPassword", "newFullName", "newEmail", "newDepotField", "newWorkshopField"];
    for (const field of formFields) {
        const elem = document.getElementById(field);
        if (elem) elem.value = "";
    }
    const roleSelect = document.getElementById("newRole");
    if (roleSelect) roleSelect.value = "operator";
    
    userManagerOriginalList = [];
    userManagerRenderTable();
    
    alert("User '" + username + "' added successfully!");
}

// Bulk import users (Admin only)
function userManagerBulkImportUsers() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can perform bulk user import!");
        return;
    }
    
    const fileInput = document.getElementById('bulkUsersExcel');
    const file = fileInput.files[0];
    
    if (!file) {
        alert("Please select an Excel file");
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);
        
        if (rows.length === 0) {
            alert("No data found in Excel file");
            return;
        }
        
        let imported = 0;
        let errors = [];
        const existingUsernames = new Set(userManagerUserList.map(u => u.username));
        let maxId = userManagerUserList.length > 0 ? Math.max(...userManagerUserList.map(u => u.id)) : 0;
        
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const username = (row.Username || row.username || '').toString().trim();
            const password = (row.Password || row.password || 'password123').toString();
            const fullName = (row.FullName || row.fullName || '').toString().trim();
            const email = (row.Email || row.email || '').toString().trim();
            const role = (row.Role || row.role || 'viewer').toString().trim();
            const depot = (row.Depot || row.depot || '').toString().trim();
            const workshop = (row.Workshop || row.workshop || '').toString().trim();
            const status = (row.Status || row.status || 'active').toString().trim();
            
            if (!username) {
                errors.push("Row " + (i + 2) + ": Username is required");
                continue;
            }
            
            if (existingUsernames.has(username)) {
                errors.push("Row " + (i + 2) + ": Username '" + username + "' already exists");
                continue;
            }
            
            maxId++;
            const newUser = {
                id: maxId,
                username: username,
                password: password,
                fullName: fullName || "",
                email: email || "",
                role: role,
                status: status === 'active' ? 'active' : 'inactive',
                depot: (role === 'operator' || role === 'workshopincharge') ? (depot || username) : null,
                workshop: (role === 'workshopincharge') ? (WORKSHOP_INCHARGE_MAPPING[username]?.workshop || workshop) : null,
                createdDate: new Date().toLocaleString(),
                lastLogin: null
            };
            
            userManagerUserList.push(newUser);
            existingUsernames.add(username);
            imported++;
        }
        
        if (imported > 0) {
            userManagerSaveUserList();
            userManagerRenderTable();
            userManagerSearchUsers(); // Reset search
        }
        
        const msg = "Imported " + imported + " users successfully!";
        if (errors.length > 0) {
            alert(msg + "\n\nErrors:\n" + errors.join("\n"));
        } else {
            alert(msg);
        }
        
        const modal = document.getElementById('bulkImportUsersModal');
        if (modal) modal.classList.add('hide');
        fileInput.value = "";
    };
    reader.readAsArrayBuffer(file);
}

// Export users to Excel (Admin only)
function userManagerExportUsers() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can export users!");
        return;
    }
    
    const exportData = userManagerUserList.map(user => ({
        'Username': user.username,
        'Full Name': user.fullName || '',
        'Email': user.email || '',
        'Role': user.role,
        'Depot': user.depot || '',
        'Workshop': user.workshop || '',
        'Status': user.status,
        'Created Date': user.createdDate,
        'Last Login': user.lastLogin || 'Never'
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Users");
    XLSX.writeFile(workbook, "users_export_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Users exported successfully!");
}

// Download user import template (Admin only)
function userManagerDownloadTemplate() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can download template!");
        return;
    }
    
    const template = [
        { Username: "newuser", Password: "password123", FullName: "New User", Email: "user@example.com", Role: "operator", Depot: "TVM", Workshop: "", Status: "active" }
    ];
    const worksheet = XLSX.utils.json_to_sheet(template);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "UserTemplate");
    XLSX.writeFile(workbook, "user_import_template.xlsx");
    alert("Template downloaded!");
}

// Edit user
function userManagerEditUser(userId) {
    const user = userManagerUserList.find(u => u.id === userId);
    if (!user) {
        alert("User not found!");
        return;
    }
    
    const editUserId = document.getElementById("editUserId");
    const editUsername = document.getElementById("editUsername");
    const editFullName = document.getElementById("editFullName");
    const editEmail = document.getElementById("editEmail");
    const editRole = document.getElementById("editRole");
    const editDepot = document.getElementById("editDepotField");
    const editWorkshop = document.getElementById("editWorkshopField");
    const editStatus = document.getElementById("editStatus");
    
    if (editUserId) editUserId.value = user.id;
    if (editUsername) editUsername.value = user.username;
    if (editFullName) editFullName.value = user.fullName || "";
    if (editEmail) editEmail.value = user.email || "";
    if (editRole) editRole.value = user.role;
    if (editDepot) editDepot.value = user.depot || "";
    if (editWorkshop) editWorkshop.value = user.workshop || "";
    if (editStatus) editStatus.value = user.status;
    
    const modal = document.getElementById("editUserModal");
    if (modal) modal.classList.remove("hide");
}

function userManagerSaveUserEdit() {
    const userId = parseInt(document.getElementById("editUserId").value);
    const fullName = document.getElementById("editFullName").value;
    const email = document.getElementById("editEmail").value;
    const role = document.getElementById("editRole").value;
    const depot = document.getElementById("editDepotField").value;
    const workshop = document.getElementById("editWorkshopField").value;
    const status = document.getElementById("editStatus").value;
    
    const userIndex = userManagerUserList.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        alert("User not found!");
        return;
    }
    
    userManagerUserList[userIndex].fullName = fullName;
    userManagerUserList[userIndex].email = email;
    userManagerUserList[userIndex].role = role;
    if (depot) userManagerUserList[userIndex].depot = depot;
    if (workshop) userManagerUserList[userIndex].workshop = workshop;
    userManagerUserList[userIndex].status = status;
    
    userManagerSaveUserList();
    
    const modal = document.getElementById("editUserModal");
    if (modal) modal.classList.add("hide");
    
    userManagerRenderTable();
    alert("User updated successfully!");
}

// Reset password
function userManagerResetPassword(userId) {
    const user = userManagerUserList.find(u => u.id === userId);
    if (!user) {
        alert("User not found!");
        return;
    }
    
    const resetUserId = document.getElementById("resetUserId");
    const resetUsername = document.getElementById("resetUsername");
    const manualPassword = document.getElementById("manualPassword");
    
    if (resetUserId) resetUserId.value = userId;
    if (resetUsername) resetUsername.value = user.username;
    if (manualPassword) manualPassword.value = "";
    
    const autoRadio = document.getElementById("autoPassword");
    const manualRadio = document.getElementById("manualPasswordRadio");
    const manualPasswordDiv = document.getElementById("manualPasswordDiv");
    
    if (autoRadio) autoRadio.checked = true;
    if (manualRadio) manualRadio.checked = false;
    if (manualPasswordDiv) manualPasswordDiv.style.display = "none";
    
    const modal = document.getElementById("resetPasswordModal");
    if (modal) modal.classList.remove("hide");
}

function userManagerConfirmResetPassword() {
    const userId = parseInt(document.getElementById("resetUserId").value);
    const passwordTypeRadios = document.querySelectorAll('input[name="passwordType"]');
    let passwordType = "auto";
    for (let i = 0; i < passwordTypeRadios.length; i++) {
        if (passwordTypeRadios[i].checked) {
            passwordType = passwordTypeRadios[i].value;
            break;
        }
    }
    
    let newPassword = "";
    let username = "";
    
    if (passwordType === "manual") {
        newPassword = document.getElementById("manualPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        
        if (!newPassword) {
            alert("Please enter a password!");
            return;
        }
        if (newPassword !== confirmPassword) {
            alert("Passwords do not match!");
            return;
        }
        if (newPassword.length < 4) {
            alert("Password must be at least 4 characters!");
            return;
        }
    } else {
        const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        for (let i = 0; i < 8; i++) {
            newPassword += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    }
    
    const userIndex = userManagerUserList.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        alert("User not found!");
        return;
    }
    
    username = userManagerUserList[userIndex].username;
    userManagerUserList[userIndex].password = newPassword;
    
    userManagerSaveUserList();
    
    const modal = document.getElementById("resetPasswordModal");
    if (modal) modal.classList.add("hide");
    
    if (passwordType === "auto") {
        alert("Password reset for '" + username + "'\n\nNew password: " + newPassword + "\n\nPlease save this password and share with the user.");
    } else {
        alert("Password reset successfully for '" + username + "'!");
    }
}

function userManagerGenerateRandomPassword() {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let password = "";
    for (let i = 0; i < 8; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const manualPassword = document.getElementById("manualPassword");
    if (manualPassword) manualPassword.value = password;
}

// Deactivate/Activate user
function userManagerDeactivateUser(userId) {
    if (confirm("Deactivate this user? They will not be able to login.")) {
        const userIndex = userManagerUserList.findIndex(u => u.id === userId && u.username !== "admin");
        if (userIndex !== -1) {
            userManagerUserList[userIndex].status = "inactive";
            userManagerSaveUserList();
            userManagerRenderTable();
            alert("User deactivated successfully!");
        } else {
            alert("Cannot deactivate admin user or user not found!");
        }
    }
}

function userManagerActivateUser(userId) {
    if (confirm("Activate this user?")) {
        const userIndex = userManagerUserList.findIndex(u => u.id === userId);
        if (userIndex !== -1) {
            userManagerUserList[userIndex].status = "active";
            userManagerSaveUserList();
            userManagerRenderTable();
            alert("User activated successfully!");
        } else {
            alert("User not found!");
        }
    }
}

// Change own password
function userManagerChangeOwnPassword() {
    const oldPassword = document.getElementById("oldPassword").value;
    const newPassword = document.getElementById("newUserPassword").value;
    const confirmPassword = document.getElementById("confirmUserPassword").value;
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    
    if (!oldPassword || !newPassword) {
        alert("Please fill all fields!");
        return;
    }
    
    if (newPassword !== confirmPassword) {
        alert("New passwords do not match!");
        return;
    }
    
    if (newPassword.length < 4) {
        alert("Password must be at least 4 characters!");
        return;
    }
    
    const userIndex = userManagerUserList.findIndex(u => u.id === currentUser.id);
    if (userIndex === -1) {
        alert("User not found!");
        return;
    }
    
    if (userManagerUserList[userIndex].password === oldPassword) {
        userManagerUserList[userIndex].password = newPassword;
        userManagerSaveUserList();
        
        const modal = document.getElementById("changePasswordModal");
        if (modal) modal.classList.add("hide");
        
        const oldPassInput = document.getElementById("oldPassword");
        const newPassInput = document.getElementById("newUserPassword");
        const confirmPassInput = document.getElementById("confirmUserPassword");
        
        if (oldPassInput) oldPassInput.value = "";
        if (newPassInput) newPassInput.value = "";
        if (confirmPassInput) confirmPassInput.value = "";
        
        alert("Password changed successfully!");
    } else {
        alert("Current password is incorrect!");
    }
}

// User Activity Dashboard
function userManagerShowActivityDashboard() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can view Activity Dashboard!");
        return;
    }
    
    const logs = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
    
    // Aggregate statistics
    const userStats = {};
    const actionStats = {};
    const dailyStats = {};
    
    for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        const username = log.user || "system";
        const action = log.action || "unknown";
        const date = log.timestamp ? log.timestamp.split('T')[0] : "unknown";
        
        userStats[username] = (userStats[username] || 0) + 1;
        actionStats[action] = (actionStats[action] || 0) + 1;
        dailyStats[date] = (dailyStats[date] || 0) + 1;
    }
    
    // Sort for display
    const topUsers = Object.entries(userStats).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const topActions = Object.entries(actionStats).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const topDays = Object.entries(dailyStats).sort((a, b) => b[1] - a[1]).slice(0, 7);
    
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-card" style="max-width: 700px;">
            <div class="modal-header">
                <h3><i class="fas fa-chart-line"></i> User Activity Dashboard</h3>
                <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
            </div>
            <div class="modal-body">
                <h4>Top Active Users</h4>
                <ul class="detail-list">
                    ${topUsers.map(([user, count]) => `<li><span class="item-name">${userManagerEscapeHtml(user)}</span><span class="item-count">${count} actions</span></li>`).join('')}
                </ul>
                <h4>Most Frequent Actions</h4>
                <ul class="detail-list">
                    ${topActions.map(([action, count]) => `<li><span class="item-name">${userManagerEscapeHtml(action)}</span><span class="item-count">${count} times</span></li>`).join('')}
                </ul>
                <h4>Activity by Day (Last 7 days)</h4>
                <ul class="detail-list">
                    ${topDays.map(([date, count]) => `<li><span class="item-name">${userManagerEscapeHtml(date)}</span><span class="item-count">${count} actions</span></li>`).join('')}
                </ul>
                <div class="total-stats" style="margin-top: 15px; padding-top: 10px; border-top: 1px solid #e2e8f0;">
                    <strong>Total Logs:</strong> ${logs.length}
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-outline" onclick="this.closest('.modal').remove()">Close</button>
                <button class="btn btn-primary" onclick="userManagerExportActivityDashboard()">Export Report</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function userManagerExportActivityDashboard() {
    const logs = JSON.parse(localStorage.getItem("keralaRtcActivityLog") || "[]");
    
    const userStats = {};
    const actionStats = {};
    const dailyStats = {};
    
    for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        const username = log.user || "system";
        const action = log.action || "unknown";
        const date = log.timestamp ? log.timestamp.split('T')[0] : "unknown";
        
        userStats[username] = (userStats[username] || 0) + 1;
        actionStats[action] = (actionStats[action] || 0) + 1;
        dailyStats[date] = (dailyStats[date] || 0) + 1;
    }
    
    const reportData = [
        { Category: "USER ACTIVITY SUMMARY", Metric: "", Count: "" },
        { Category: "Top Users", Metric: "Username", Count: "Actions" },
        ...Object.entries(userStats).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([user, count]) => ({ Category: "User Activity", Metric: user, Count: count })),
        { Category: "", Metric: "", Count: "" },
        { Category: "ACTION FREQUENCY", Metric: "", Count: "" },
        { Category: "Top Actions", Metric: "Action", Count: "Frequency" },
        ...Object.entries(actionStats).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([action, count]) => ({ Category: "Action Stats", Metric: action, Count: count })),
        { Category: "", Metric: "", Count: "" },
        { Category: "DAILY ACTIVITY", Metric: "", Count: "" },
        { Category: "Date", Metric: "Date", Count: "Actions" },
        ...Object.entries(dailyStats).sort((a, b) => b[1] - a[1]).map(([date, count]) => ({ Category: "Daily Activity", Metric: date, Count: count })),
        { Category: "", Metric: "", Count: "" },
        { Category: "SUMMARY", Metric: "Total Logs", Count: logs.length }
    ];
    
    const worksheet = XLSX.utils.json_to_sheet(reportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Activity Dashboard");
    XLSX.writeFile(workbook, "activity_dashboard_" + new Date().toISOString().slice(0,10) + ".xlsx");
    alert("Activity dashboard exported!");
}

// View activity log (with role-based filtering)
function userManagerViewActivityLog() {
    let storedLog = localStorage.getItem("keralaRtcActivityLog");
    let logs = [];
    if (storedLog) {
        try {
            logs = JSON.parse(storedLog);
        } catch(e) {
            console.error("Error parsing logs:", e);
        }
    }
    
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    
    // Role-based filtering for activity log
    let filteredLogs = logs;
    if (currentUser.role === 'operator') {
        filteredLogs = logs.filter(log => log.user === currentUser.username);
    } else if (currentUser.role === 'workshopincharge') {
        const userWorkshop = WORKSHOP_INCHARGE_MAPPING[currentUser.username]?.workshop || currentUser.username;
        const usersUnderWorkshop = userManagerUserList.filter(u => u.workshop === userWorkshop).map(u => u.username);
        filteredLogs = logs.filter(log => usersUnderWorkshop.includes(log.user) || log.user === currentUser.username);
    }
    
    const tbody = document.getElementById("activityLogBody");
    if (!tbody) return;
    
    if (filteredLogs.length === 0) {
        tbody.innerHTML = '<td><td colspan="4" style="text-align:center;">No activity records found. </div> ';
    } else {
        tbody.innerHTML = "";
        const displayLogs = filteredLogs.slice(0, 100);
        for (let i = 0; i < displayLogs.length; i++) {
            const log = displayLogs[i];
            const row = tbody.insertRow();
            row.insertCell(0).innerText = log.timestamp || "-";
            row.insertCell(1).innerHTML = userManagerGetRoleBadge(log.role || 'user');
            row.insertCell(2).innerText = log.action || "-";
            row.insertCell(3).innerText = log.details || "-";
            row.insertCell(4).innerText = log.user || "System";
        }
    }
    
    const modal = document.getElementById("activityLogModal");
    if (modal) modal.classList.remove("hide");
}

function userManagerClearActivityLog() {
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    if (currentUser.role !== 'admin') {
        alert("Only Admin can clear activity logs!");
        return;
    }
    
    if (confirm("Delete all activity logs? This cannot be undone.")) {
        localStorage.removeItem("keralaRtcActivityLog");
        const modal = document.getElementById("activityLogModal");
        if (modal) modal.classList.add("hide");
        alert("Activity log cleared!");
    }
}

// Attach all event listeners
function userManagerAttachEvents() {
    console.log("Attaching user management events");
    
    // Add User Modal
    const addUserBtn = document.getElementById("addUserBtn");
    if (addUserBtn) {
        addUserBtn.onclick = function() {
            const modal = document.getElementById("addUserModal");
            const depotField = document.getElementById("newDepotGroup");
            const workshopField = document.getElementById("newWorkshopGroup");
            if (depotField) depotField.style.display = "block";
            if (workshopField) workshopField.style.display = "block";
            modal.classList.remove("hide");
        };
    }
    
    // Role change handler to show/hide depot/workshop fields
    const roleSelect = document.getElementById("newRole");
    if (roleSelect) {
        roleSelect.onchange = function() {
            const depotField = document.getElementById("newDepotGroup");
            const workshopField = document.getElementById("newWorkshopGroup");
            if (this.value === 'operator') {
                if (depotField) depotField.style.display = "block";
                if (workshopField) workshopField.style.display = "none";
            } else if (this.value === 'workshopincharge') {
                if (depotField) depotField.style.display = "block";
                if (workshopField) workshopField.style.display = "block";
            } else {
                if (depotField) depotField.style.display = "none";
                if (workshopField) workshopField.style.display = "none";
            }
        };
    }
    
    // Bulk Import User Modal
    const bulkImportBtn = document.getElementById("bulkImportUsersBtn");
    if (bulkImportBtn) {
        bulkImportBtn.onclick = function() {
            const modal = document.getElementById("bulkImportUsersModal");
            if (modal) modal.classList.remove("hide");
        };
    }
    
    // Export Users
    const exportUsersBtn = document.getElementById("exportUsersBtn");
    if (exportUsersBtn) {
        exportUsersBtn.onclick = userManagerExportUsers;
    }
    
    // Download Template
    const downloadTemplateBtn = document.getElementById("downloadUserTemplateBtn");
    if (downloadTemplateBtn) {
        downloadTemplateBtn.onclick = userManagerDownloadTemplate;
    }
    
    // Activity Dashboard
    const activityDashboardBtn = document.getElementById("viewActivityDashboardBtn");
    if (activityDashboardBtn) {
        activityDashboardBtn.onclick = userManagerShowActivityDashboard;
    }
    
    // Close Add User Modal
    const closeAddButtons = ["closeAddUserModal", "closeAddUserModalBtn"];
    for (const btnId of closeAddButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("addUserModal");
                modal.classList.add("hide");
                const form = document.getElementById("addUserForm");
                if (form) form.reset();
            };
        }
    }
    
    // Close Bulk Import Modal
    const closeBulkButtons = ["closeBulkImportModal", "closeBulkImportModalBtn"];
    for (const btnId of closeBulkButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("bulkImportUsersModal");
                modal.classList.add("hide");
                const fileInput = document.getElementById("bulkUsersExcel");
                if (fileInput) fileInput.value = "";
            };
        }
    }
    
    // Submit Add User
    const submitAdd = document.getElementById("submitAddUser");
    if (submitAdd) submitAdd.onclick = userManagerAddNewUser;
    
    // Submit Bulk Import
    const confirmBulk = document.getElementById("confirmBulkImportUsers");
    if (confirmBulk) confirmBulk.onclick = userManagerBulkImportUsers;
    
    // Close Edit User Modal
    const closeEditButtons = ["closeEditUserModal", "closeEditUserModalBtn"];
    for (const btnId of closeEditButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("editUserModal");
                modal.classList.add("hide");
            };
        }
    }
    
    // Submit Edit User
    const submitEdit = document.getElementById("submitEditUser");
    if (submitEdit) submitEdit.onclick = userManagerSaveUserEdit;
    
    // Close Reset Password Modal
    const closeResetButtons = ["closeResetPasswordModal", "closeResetPasswordModalBtn"];
    for (const btnId of closeResetButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("resetPasswordModal");
                modal.classList.add("hide");
            };
        }
    }
    
    // Submit Reset Password
    const submitReset = document.getElementById("submitResetPassword");
    if (submitReset) submitReset.onclick = userManagerConfirmResetPassword;
    
    // Generate Password
    const genPass = document.getElementById("generatePasswordBtn");
    if (genPass) genPass.onclick = userManagerGenerateRandomPassword;
    
    // Password Type Toggle
    const manualPasswordDiv = document.getElementById("manualPasswordDiv");
    const autoRadio = document.getElementById("autoPassword");
    const manualRadio = document.getElementById("manualPasswordRadio");
    
    if (autoRadio && manualRadio && manualPasswordDiv) {
        autoRadio.onchange = function() {
            manualPasswordDiv.style.display = "none";
        };
        manualRadio.onchange = function() {
            manualPasswordDiv.style.display = "block";
        };
        if (autoRadio.checked) manualPasswordDiv.style.display = "none";
        if (manualRadio && manualRadio.checked) manualPasswordDiv.style.display = "block";
    }
    
    // Change Own Password
    const changeBtn = document.getElementById("changeOwnPasswordBtn");
    if (changeBtn) {
        changeBtn.onclick = function() {
            const modal = document.getElementById("changePasswordModal");
            modal.classList.remove("hide");
            const oldPass = document.getElementById("oldPassword");
            const newPass = document.getElementById("newUserPassword");
            const confirmPass = document.getElementById("confirmUserPassword");
            if (oldPass) oldPass.value = "";
            if (newPass) newPass.value = "";
            if (confirmPass) confirmPass.value = "";
        };
    }
    
    // Close Change Password Modal
    const closeChangeButtons = ["closeChangePasswordModal", "closeChangePasswordModalBtn"];
    for (const btnId of closeChangeButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("changePasswordModal");
                modal.classList.add("hide");
            };
        }
    }
    
    // Submit Change Password
    const submitChange = document.getElementById("submitChangePassword");
    if (submitChange) submitChange.onclick = userManagerChangeOwnPassword;
    
    // Activity Log
    const logBtn = document.getElementById("viewActivityLogBtn");
    if (logBtn) logBtn.onclick = userManagerViewActivityLog;
    
    // Close Activity Log Modal
    const closeLogButtons = ["closeActivityLogModal", "closeActivityLogModalBtn"];
    for (const btnId of closeLogButtons) {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.onclick = function() {
                const modal = document.getElementById("activityLogModal");
                modal.classList.add("hide");
            };
        }
    }
    
    // Clear Activity Log
    const clearLog = document.getElementById("clearActivityLogBtn");
    if (clearLog) clearLog.onclick = userManagerClearActivityLog;
    
    // Pagination
    const prevBtn = document.getElementById("userPrevPageBtn");
    if (prevBtn) {
        prevBtn.onclick = function() {
            if (userManagerCurrentPage > 1) {
                userManagerCurrentPage--;
                userManagerRenderTable();
            }
        };
    }
    
    const nextBtn = document.getElementById("userNextPageBtn");
    if (nextBtn) {
        nextBtn.onclick = function() {
            const totalPages = Math.ceil(userManagerUserList.length / userManagerRowsPerPage);
            if (userManagerCurrentPage < totalPages) {
                userManagerCurrentPage++;
                userManagerRenderTable();
            }
        };
    }
    
    // Search Input
    const searchInput = document.getElementById("userSearchInput");
    if (searchInput) searchInput.oninput = userManagerSearchUsers;
}

// Initialize user management
function userManagerInit() {
    console.log("Initializing user management with Workshop Incharge and Depot mapping...");
    
    const usersTable = document.getElementById("usersTableBody");
    if (!usersTable) {
        console.warn("usersTableBody not found, waiting for DOM...");
        setTimeout(userManagerInit, 100);
        return;
    }
    
    userManagerLoadUserList();
    userManagerRenderTable();
    userManagerAttachEvents();
    
    // Show/hide admin-only buttons based on role
    const currentUser = JSON.parse(localStorage.getItem("rtcCurrentUser") || "{}");
    const isAdmin = currentUser.role === 'admin';
    
    const bulkImportBtn = document.getElementById("bulkImportUsersBtn");
    const exportUsersBtn = document.getElementById("exportUsersBtn");
    const downloadTemplateBtn = document.getElementById("downloadUserTemplateBtn");
    const activityDashboardBtn = document.getElementById("viewActivityDashboardBtn");
    const clearLogBtn = document.getElementById("clearActivityLogBtn");
    
    if (bulkImportBtn) bulkImportBtn.style.display = isAdmin ? "inline-flex" : "none";
    if (exportUsersBtn) exportUsersBtn.style.display = isAdmin ? "inline-flex" : "none";
    if (downloadTemplateBtn) downloadTemplateBtn.style.display = isAdmin ? "inline-flex" : "none";
    if (activityDashboardBtn) activityDashboardBtn.style.display = isAdmin ? "inline-flex" : "none";
    if (clearLogBtn) clearLogBtn.style.display = isAdmin ? "inline-flex" : "none";
}

// Make functions global
window.userManagerEditUser = userManagerEditUser;
window.userManagerResetPassword = userManagerResetPassword;
window.userManagerDeactivateUser = userManagerDeactivateUser;
window.userManagerActivateUser = userManagerActivateUser;
window.userManagerAddNewUser = userManagerAddNewUser;
window.userManagerExportActivityDashboard = userManagerExportActivityDashboard;

// Initialize module
window.usermanager = {
    init: function() {
        console.log("usermanager.init called");
        setTimeout(userManagerInit, 100);
    },
    refresh: function() {
        userManagerLoadUserList();
        userManagerRenderTable();
    }
};

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        setTimeout(userManagerInit, 100);
    });
} else {
    setTimeout(userManagerInit, 100);
}