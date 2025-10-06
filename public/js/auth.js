// Authentication Functions

// Handle login form submission
document.getElementById('login-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    if (!username || !password) {
        showNotification('Please enter both username and password', 'error');
        return;
    }
    
    try {
        const response = await makeAPIRequest('/auth/login', {
            method: 'POST',
            body: { username, password }
        });
        
        if (response.success) {
            authToken = response.data.token;
            currentUser = response.data.user;
            
            // Save to localStorage
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            showNotification(`Welcome back, ${currentUser.full_name}!`, 'success');
            showMainApplication();
        }
    } catch (error) {
        showNotification(error.message || 'Login failed', 'error');
    }
});

// Fill demo login credentials
function fillDemoLogin(username, password) {
    document.getElementById('username').value = username;
    document.getElementById('password').value = password;
}

// Show registration form
function showRegisterForm() {
    const authCard = document.querySelector('#auth-section .card');
    authCard.innerHTML = `
        <div class="card-header bg-success text-white text-center">
            <h4><i class="fas fa-user-plus me-2"></i>Register</h4>
        </div>
        <div class="card-body">
            <form id="register-form">
                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label for="reg-username" class="form-label">Username</label>
                        <input type="text" class="form-control" id="reg-username" required>
                    </div>
                    <div class="col-md-6 mb-3">
                        <label for="reg-email" class="form-label">Email</label>
                        <input type="email" class="form-control" id="reg-email" required>
                    </div>
                </div>
                
                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label for="reg-password" class="form-label">Password</label>
                        <input type="password" class="form-control" id="reg-password" required>
                    </div>
                    <div class="col-md-6 mb-3">
                        <label for="reg-confirm-password" class="form-label">Confirm Password</label>
                        <input type="password" class="form-control" id="reg-confirm-password" required>
                    </div>
                </div>
                
                <div class="mb-3">
                    <label for="reg-full-name" class="form-label">Full Name</label>
                    <input type="text" class="form-control" id="reg-full-name" required>
                </div>
                
                <div class="mb-3">
                    <label for="reg-phone" class="form-label">Phone Number</label>
                    <input type="tel" class="form-control" id="reg-phone">
                </div>
                
                <div class="mb-3">
                    <label for="reg-role" class="form-label">Register As</label>
                    <select class="form-select" id="reg-role">
                        <option value="passenger">Passenger</option>
                        <option value="customer_service">Customer Service Executive</option>
                    </select>
                </div>
                
                <button type="submit" class="btn btn-success w-100">
                    <i class="fas fa-user-plus me-1"></i>Register
                </button>
            </form>
            
            <hr>
            
            <div class="text-center">
                <small class="text-muted">Already have an account? 
                    <a href="#" onclick="showLoginForm()">Login here</a>
                </small>
            </div>
        </div>
    `;
    
    // Handle registration form submission
    document.getElementById('register-form').addEventListener('submit', handleRegistration);
}

// Show login form (back from registration)
function showLoginForm() {
    location.reload(); // Simple way to go back to login form
}

// Handle registration
async function handleRegistration(e) {
    e.preventDefault();
    
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const confirmPassword = document.getElementById('reg-confirm-password').value;
    const fullName = document.getElementById('reg-full-name').value;
    const phone = document.getElementById('reg-phone').value;
    const role = document.getElementById('reg-role').value;
    
    // Validation
    if (!username || !email || !password || !fullName) {
        showNotification('Please fill in all required fields', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        showNotification('Passwords do not match', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('Password must be at least 6 characters long', 'error');
        return;
    }
    
    try {
        const response = await makeAPIRequest('/auth/register', {
            method: 'POST',
            body: {
                username,
                email,
                password,
                fullName,
                phone,
                role
            }
        });
        
        if (response.success) {
            authToken = response.data.token;
            currentUser = response.data.user;
            
            // Save to localStorage
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            showNotification(`Registration successful! Welcome, ${currentUser.full_name}!`, 'success');
            showMainApplication();
        }
    } catch (error) {
        showNotification(error.message || 'Registration failed', 'error');
    }
}

// Update profile
async function updateProfile(profileData) {
    try {
        const response = await makeAPIRequest('/auth/profile', {
            method: 'PUT',
            body: profileData
        });
        
        if (response.success) {
            currentUser = response.data;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            showNotification('Profile updated successfully', 'success');
            return true;
        }
    } catch (error) {
        showNotification(error.message || 'Failed to update profile', 'error');
        return false;
    }
}

// Change password
async function changePassword(currentPassword, newPassword) {
    try {
        const response = await makeAPIRequest('/auth/change-password', {
            method: 'PUT',
            body: {
                currentPassword,
                newPassword
            }
        });
        
        if (response.success) {
            showNotification('Password changed successfully', 'success');
            return true;
        }
    } catch (error) {
        showNotification(error.message || 'Failed to change password', 'error');
        return false;
    }
}

// Check authentication status
function isAuthenticated() {
    return authToken && currentUser;
}

// Check if user has specific role
function hasRole(role) {
    return currentUser && currentUser.role === role;
}

// Check if user has any of the specified roles
function hasAnyRole(roles) {
    return currentUser && roles.includes(currentUser.role);
}