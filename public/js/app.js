// Global application state
let currentUser = null;
let authToken = null;

// API Configuration
const API_BASE_URL = '/api';

// Utility Functions
function showLoading(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = '<div class="text-center text-muted"><i class="fas fa-spinner fa-spin"></i> Loading...</div>';
    }
}

function showError(elementId, message) {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = `<div class="alert alert-danger"><i class="fas fa-exclamation-triangle me-2"></i>${message}</div>`;
    }
}

function showSuccess(message) {
    showNotification(message, 'success');
}

function showNotification(message, type = 'info') {
    const alertClass = {
        'success': 'alert-success',
        'error': 'alert-danger',
        'warning': 'alert-warning',
        'info': 'alert-info'
    }[type] || 'alert-info';

    const notification = document.createElement('div');
    notification.className = `alert ${alertClass} alert-dismissible fade show position-fixed`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; max-width: 400px;';
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    document.body.appendChild(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);
}

// API Helper Functions
async function makeAPIRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(authToken && { 'Authorization': `Bearer ${authToken}` })
        }
    };

    const finalOptions = { ...defaultOptions, ...options };
    
    if (finalOptions.body && typeof finalOptions.body === 'object') {
        finalOptions.body = JSON.stringify(finalOptions.body);
    }

    try {
        const response = await fetch(url, finalOptions);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API Request Error:', error);
        throw error;
    }
}

// Navigation Functions
function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.style.display = 'none';
    });

    // Show selected section
    const section = document.getElementById(sectionId + '-section');
    if (section) {
        section.style.display = 'block';
        section.classList.add('fade-in-up');
    }

    // Update navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    const navLink = document.querySelector(`a[href="#${sectionId}"]`);
    if (navLink) {
        navLink.classList.add('active');
    }

    // Load section-specific data
    loadSectionData(sectionId);
}

function loadSectionData(sectionId) {
    switch (sectionId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'concerns':
            loadConcerns();
            break;
        case 'refunds':
            loadRefunds();
            break;
        case 'trains':
            loadTrains();
            break;
        case 'reviews':
            loadReviews();
            break;
    }
}

// Format Helper Functions
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

function getStatusBadge(status, type = 'status') {
    const badges = {
        status: {
            'open': 'status-open',
            'in_progress': 'status-in-progress',
            'resolved': 'status-resolved',
            'closed': 'status-closed'
        },
        priority: {
            'low': 'priority-low',
            'medium': 'priority-medium',
            'high': 'priority-high',
            'urgent': 'priority-urgent'
        }
    };

    const badgeClass = badges[type]?.[status] || 'bg-secondary';
    const displayText = status.replace('_', ' ').toUpperCase();
    
    return `<span class="badge status-badge ${badgeClass}">${displayText}</span>`;
}

function generateStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    let stars = '';

    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }

    if (hasHalfStar) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }

    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }

    return `<span class="rating-stars">${stars}</span>`;
}

// Event Listeners
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is already logged in
    const savedToken = localStorage.getItem('authToken');
    const savedUser = localStorage.getItem('currentUser');

    if (savedToken && savedUser) {
        authToken = savedToken;
        currentUser = JSON.parse(savedUser);
        showMainApplication();
    } else {
        showAuthSection();
    }

    // Navigation event listeners
    document.querySelectorAll('.nav-link[href^="#"]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const sectionId = this.getAttribute('href').substring(1);
            showSection(sectionId);
        });
    });

    // Load notifications periodically
    if (authToken) {
        loadNotifications();
        setInterval(loadNotifications, 30000); // Every 30 seconds
    }
});

function showAuthSection() {
    document.getElementById('auth-section').style.display = 'block';
    document.getElementById('app-section').style.display = 'none';
}

function showMainApplication() {
    document.getElementById('auth-section').style.display = 'none';
    document.getElementById('app-section').style.display = 'block';
    
    // Update user display
    if (currentUser) {
        document.getElementById('user-name').textContent = currentUser.full_name || currentUser.username;
    }
    
    // Show dashboard by default
    showSection('dashboard');
    
    // Load user's bookings for dropdowns
    loadUserBookings();
}

async function loadUserBookings() {
    try {
        const response = await makeAPIRequest('/bookings');
        if (response.success) {
            const bookingSelect = document.getElementById('concern-booking');
            if (bookingSelect) {
                bookingSelect.innerHTML = '<option value="">Select a booking (optional)</option>';
                response.data.bookings.forEach(booking => {
                    const option = document.createElement('option');
                    option.value = booking.id;
                    option.textContent = `${booking.booking_reference} - ${booking.train_name} (${formatDate(booking.travel_date)})`;
                    bookingSelect.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Error loading user bookings:', error);
    }
}

async function loadNotifications() {
    try {
        const response = await makeAPIRequest('/notifications?unread_only=true');
        if (response.success) {
            const badge = document.getElementById('notification-badge');
            const list = document.getElementById('notification-list');
            
            if (response.data.unreadCount > 0) {
                badge.textContent = response.data.unreadCount;
                badge.style.display = 'inline';
                
                // Update notification list
                list.innerHTML = `
                    <li><h6 class="dropdown-header">Notifications (${response.data.unreadCount})</h6></li>
                    <li><hr class="dropdown-divider"></li>
                `;
                
                response.data.notifications.slice(0, 5).forEach(notification => {
                    const item = document.createElement('li');
                    item.innerHTML = `
                        <a class="dropdown-item notification-item ${notification.is_read ? '' : 'unread'}" 
                           href="#" onclick="markNotificationAsRead(${notification.id})">
                            <div class="fw-bold">${notification.title}</div>
                            <div class="text-muted small">${notification.message.substring(0, 50)}...</div>
                            <div class="text-muted small">${formatDate(notification.created_at)}</div>
                        </a>
                    `;
                    list.appendChild(item);
                });
                
                if (response.data.notifications.length > 5) {
                    list.innerHTML += `
                        <li><hr class="dropdown-divider"></li>
                        <li><a class="dropdown-item text-center" href="#notifications">View All Notifications</a></li>
                    `;
                }
            } else {
                badge.style.display = 'none';
                list.innerHTML = `
                    <li><h6 class="dropdown-header">Notifications</h6></li>
                    <li><hr class="dropdown-divider"></li>
                    <li><a class="dropdown-item text-muted">No new notifications</a></li>
                `;
            }
        }
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

async function markNotificationAsRead(notificationId) {
    try {
        await makeAPIRequest(`/notifications/${notificationId}/read`, {
            method: 'PUT'
        });
        loadNotifications(); // Refresh notifications
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    showAuthSection();
    showNotification('Logged out successfully', 'info');
}