// ==================== NOTIFICATION SYSTEM ====================

let notifications = [];
let notificationPreferences = {
    email: true,
    sms: false,
    inApp: true,
    alerts: {
        documentExpiry: true,
        maintenanceDue: true,
        approvalRequired: true,
        busReleased: true,
        overdueDock: true
    }
};

function loadNotifications() {
    const stored = localStorage.getItem("userNotifications");
    if (stored) {
        try {
            notifications = JSON.parse(stored);
        } catch(e) {
            notifications = [];
        }
    }
}

function saveNotifications() {
    localStorage.setItem("userNotifications", JSON.stringify(notifications));
}

function addNotification(title, message, type, link = null) {
    const notification = {
        id: Date.now(),
        title: title,
        message: message,
        type: type, // 'info', 'success', 'warning', 'error'
        link: link,
        read: false,
        createdAt: new Date().toISOString(),
        userId: currentUser?.id
    };
    notifications.unshift(notification);
    
    // Keep only last 100 notifications
    if (notifications.length > 100) notifications = notifications.slice(0, 100);
    saveNotifications();
    
    // Show in-app notification
    if (notificationPreferences.inApp) {
        showToastNotification(title, message, type);
    }
    
    renderNotificationCenter();
    updateNotificationBadge();
}

function showToastNotification(title, message, type) {
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    toast.innerHTML = `
        <div class="toast-icon"><i class="fas ${type === 'error' ? 'fa-exclamation-circle' : type === 'warning' ? 'fa-exclamation-triangle' : type === 'success' ? 'fa-check-circle' : 'fa-info-circle'}"></i></div>
        <div class="toast-content"><strong>${title}</strong><p>${message}</p></div>
        <button class="toast-close">&times;</button>
    `;
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 100);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 5000);
    
    toast.querySelector('.toast-close').onclick = () => toast.remove();
}

function renderNotificationCenter() {
    const center = document.getElementById("notificationCenter");
    if (!center) return;
    
    const unreadCount = notifications.filter(n => !n.read).length;
    
    center.innerHTML = `
        <div class="notification-header">
            <h3><i class="fas fa-bell"></i> Notifications <span class="badge">${unreadCount}</span></h3>
            <button class="btn-sm" onclick="markAllAsRead()">Mark all as read</button>
        </div>
        <div class="notification-list">
            ${notifications.length === 0 ? '<div class="no-notifications">No notifications</div>' : 
                notifications.map(n => `
                    <div class="notification-item ${n.read ? 'read' : 'unread'} notification-${n.type}" onclick="markAsRead(${n.id})">
                        <div class="notification-icon"><i class="fas ${getNotificationIcon(n.type)}"></i></div>
                        <div class="notification-content">
                            <div class="notification-title">${escapeHtml(n.title)}</div>
                            <div class="notification-message">${escapeHtml(n.message)}</div>
                            <div class="notification-time">${formatRelativeTime(n.createdAt)}</div>
                        </div>
                        ${n.link ? `<a href="${n.link}" class="notification-link"><i class="fas fa-arrow-right"></i></a>` : ''}
                    </div>
                `).join('')
            }
        </div>
    `;
}

function updateNotificationBadge() {
    const unreadCount = notifications.filter(n => !n.read).length;
    const badge = document.getElementById("notificationBadge");
    if (badge) {
        badge.innerText = unreadCount;
        badge.style.display = unreadCount > 0 ? 'flex' : 'none';
    }
}

function sendEmailNotification(email, subject, body) {
    // Integrate with email service
    console.log(`Sending email to ${email}: ${subject}`);
    // Add to activity log
    addActivityLog(currentUser?.id, currentUser?.username, "EMAIL_SENT", `Email sent to ${email}: ${subject}`);
}