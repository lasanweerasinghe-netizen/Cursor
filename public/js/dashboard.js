// Dashboard Functions

async function loadDashboardData() {
    showLoading('stats-cards');
    showLoading('recent-activity');
    
    try {
        await Promise.all([
            loadDashboardStats(),
            loadRecentActivity()
        ]);
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

async function loadDashboardStats() {
    try {
        const statsContainer = document.getElementById('stats-cards');
        
        if (hasAnyRole(['customer_service', 'admin'])) {
            // Load stats for customer service/admin
            const [concernStats, refundStats, bookingStats] = await Promise.all([
                makeAPIRequest('/concerns/stats/summary'),
                makeAPIRequest('/refunds/stats/summary'),
                makeAPIRequest('/bookings/stats/summary')
            ]);
            
            statsContainer.innerHTML = `
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-exclamation-circle"></i>
                        </div>
                        <h3 class="stats-number">${concernStats.data.overview.total_concerns || 0}</h3>
                        <p class="stats-label">Total Concerns</p>
                        <div class="mt-2">
                            <small>${concernStats.data.overview.open_concerns || 0} Open • ${concernStats.data.overview.in_progress_concerns || 0} In Progress</small>
                        </div>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-money-bill-wave"></i>
                        </div>
                        <h3 class="stats-number">${refundStats.data.total_refunds || 0}</h3>
                        <p class="stats-label">Total Refunds</p>
                        <div class="mt-2">
                            <small>${formatCurrency(refundStats.data.total_refunded_amount || 0)} Processed</small>
                        </div>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-ticket-alt"></i>
                        </div>
                        <h3 class="stats-number">${bookingStats.data.overview.total_bookings || 0}</h3>
                        <p class="stats-label">Total Bookings</p>
                        <div class="mt-2">
                            <small>${formatCurrency(bookingStats.data.overview.total_revenue || 0)} Revenue</small>
                        </div>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-clock"></i>
                        </div>
                        <h3 class="stats-number">${Math.round(concernStats.data.avgResolutionHours || 0)}h</h3>
                        <p class="stats-label">Avg Resolution Time</p>
                        <div class="mt-2">
                            <small>${concernStats.data.overview.resolved_concerns || 0} Resolved Cases</small>
                        </div>
                    </div>
                </div>
            `;
        } else {
            // Load stats for passengers
            const [concerns, bookings] = await Promise.all([
                makeAPIRequest('/concerns'),
                makeAPIRequest('/bookings')
            ]);
            
            const openConcerns = concerns.data.concerns.filter(c => ['open', 'in_progress'].includes(c.status)).length;
            const completedTrips = bookings.data.bookings.filter(b => b.booking_status === 'confirmed' && new Date(b.travel_date) < new Date()).length;
            
            statsContainer.innerHTML = `
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-exclamation-circle"></i>
                        </div>
                        <h3 class="stats-number">${openConcerns}</h3>
                        <p class="stats-label">Active Concerns</p>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-ticket-alt"></i>
                        </div>
                        <h3 class="stats-number">${bookings.data.bookings.length}</h3>
                        <p class="stats-label">Total Bookings</p>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-check-circle"></i>
                        </div>
                        <h3 class="stats-number">${completedTrips}</h3>
                        <p class="stats-label">Completed Trips</p>
                    </div>
                </div>
                
                <div class="col-lg-3 col-md-6">
                    <div class="stats-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                        <div class="stats-icon">
                            <i class="fas fa-star"></i>
                        </div>
                        <h3 class="stats-number">${concerns.data.concerns.filter(c => c.status === 'resolved').length}</h3>
                        <p class="stats-label">Resolved Issues</p>
                    </div>
                </div>
            `;
        }
    } catch (error) {
        showError('stats-cards', 'Failed to load statistics');
    }
}

async function loadRecentActivity() {
    try {
        const activityContainer = document.getElementById('recent-activity');
        
        if (hasAnyRole(['customer_service', 'admin'])) {
            // Load recent concerns for customer service
            const response = await makeAPIRequest('/concerns?limit=5');
            
            if (response.success && response.data.concerns.length > 0) {
                let activityHTML = '<div class="timeline">';
                
                response.data.concerns.forEach(concern => {
                    activityHTML += `
                        <div class="timeline-item">
                            <div class="timeline-content">
                                <div class="d-flex justify-content-between align-items-start">
                                    <div>
                                        <h6 class="mb-1">${concern.subject}</h6>
                                        <p class="text-muted mb-1">${concern.customer_name}</p>
                                        <small class="text-muted">
                                            ${getStatusBadge(concern.status)} • 
                                            ${getStatusBadge(concern.priority, 'priority')} • 
                                            ${formatDate(concern.created_at)}
                                        </small>
                                    </div>
                                    <button class="btn btn-sm btn-outline-primary" onclick="viewConcernDetail(${concern.id})">
                                        View
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                });
                
                activityHTML += '</div>';
                activityContainer.innerHTML = activityHTML;
            } else {
                activityContainer.innerHTML = '<div class="text-center text-muted">No recent activity</div>';
            }
        } else {
            // Load recent activity for passengers
            const [concerns, bookings] = await Promise.all([
                makeAPIRequest('/concerns?limit=3'),
                makeAPIRequest('/bookings?limit=3')
            ]);
            
            let activityHTML = '<div class="timeline">';
            
            // Combine and sort by date
            const activities = [
                ...concerns.data.concerns.map(c => ({ ...c, type: 'concern' })),
                ...bookings.data.bookings.map(b => ({ ...b, type: 'booking' }))
            ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
            
            if (activities.length > 0) {
                activities.forEach(activity => {
                    if (activity.type === 'concern') {
                        activityHTML += `
                            <div class="timeline-item">
                                <div class="timeline-content">
                                    <div class="d-flex justify-content-between align-items-start">
                                        <div>
                                            <h6 class="mb-1">
                                                <i class="fas fa-exclamation-circle me-1 text-warning"></i>
                                                ${activity.subject}
                                            </h6>
                                            <p class="text-muted mb-1">${activity.concern_type.replace('_', ' ')}</p>
                                            <small class="text-muted">
                                                ${getStatusBadge(activity.status)} • ${formatDate(activity.created_at)}
                                            </small>
                                        </div>
                                        <button class="btn btn-sm btn-outline-primary" onclick="viewConcernDetail(${activity.id})">
                                            View
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `;
                    } else {
                        activityHTML += `
                            <div class="timeline-item">
                                <div class="timeline-content">
                                    <div class="d-flex justify-content-between align-items-start">
                                        <div>
                                            <h6 class="mb-1">
                                                <i class="fas fa-ticket-alt me-1 text-primary"></i>
                                                Booking ${activity.booking_reference}
                                            </h6>
                                            <p class="text-muted mb-1">${activity.train_name}</p>
                                            <small class="text-muted">
                                                ${getStatusBadge(activity.booking_status)} • ${formatDate(activity.travel_date)}
                                            </small>
                                        </div>
                                        <button class="btn btn-sm btn-outline-primary" onclick="viewBookingDetail(${activity.id})">
                                            View
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `;
                    }
                });
            } else {
                activityHTML = '<div class="text-center text-muted">No recent activity</div>';
            }
            
            activityHTML += '</div>';
            activityContainer.innerHTML = activityHTML;
        }
    } catch (error) {
        showError('recent-activity', 'Failed to load recent activity');
    }
}

// Quick action functions
function showNewConcernModal() {
    const modal = new bootstrap.Modal(document.getElementById('newConcernModal'));
    modal.show();
}

function showTrainStatus() {
    showSection('trains');
}

function showBookingSearch() {
    if (hasAnyRole(['customer_service', 'admin'])) {
        // Show booking search for customer service
        showBookingSearchModal();
    } else {
        // Go to user's bookings
        showSection('bookings');
    }
}

function showBookingSearchModal() {
    // Create and show booking search modal for customer service
    const modalHTML = `
        <div class="modal fade" id="bookingSearchModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-search me-2"></i>Search Bookings
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="row mb-3">
                            <div class="col-md-6">
                                <label class="form-label">Booking Reference</label>
                                <input type="text" class="form-control" id="search-booking-ref" placeholder="Enter booking reference">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Passenger Name</label>
                                <input type="text" class="form-control" id="search-passenger-name" placeholder="Enter passenger name">
                            </div>
                        </div>
                        <div class="row mb-3">
                            <div class="col-md-6">
                                <label class="form-label">Email</label>
                                <input type="email" class="form-control" id="search-email" placeholder="Enter email">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label">Phone</label>
                                <input type="tel" class="form-control" id="search-phone" placeholder="Enter phone number">
                            </div>
                        </div>
                        <button class="btn btn-primary" onclick="performBookingSearch()">
                            <i class="fas fa-search me-1"></i>Search
                        </button>
                        
                        <div id="booking-search-results" class="mt-4"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal if any
    const existing = document.getElementById('bookingSearchModal');
    if (existing) existing.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modal = new bootstrap.Modal(document.getElementById('bookingSearchModal'));
    modal.show();
}

async function performBookingSearch() {
    const bookingRef = document.getElementById('search-booking-ref').value;
    const passengerName = document.getElementById('search-passenger-name').value;
    const email = document.getElementById('search-email').value;
    const phone = document.getElementById('search-phone').value;
    
    const params = new URLSearchParams();
    if (bookingRef) params.append('booking_reference', bookingRef);
    if (passengerName) params.append('passenger_name', passengerName);
    if (email) params.append('email', email);
    if (phone) params.append('phone', phone);
    
    if (!params.toString()) {
        showNotification('Please enter at least one search criteria', 'warning');
        return;
    }
    
    showLoading('booking-search-results');
    
    try {
        const response = await makeAPIRequest(`/bookings/search/all?${params.toString()}`);
        
        if (response.success) {
            const resultsContainer = document.getElementById('booking-search-results');
            
            if (response.data.length === 0) {
                resultsContainer.innerHTML = '<div class="text-center text-muted">No bookings found</div>';
                return;
            }
            
            let resultsHTML = '<h6>Search Results:</h6><div class="table-responsive"><table class="table table-hover">';
            resultsHTML += `
                <thead>
                    <tr>
                        <th>Reference</th>
                        <th>Passenger</th>
                        <th>Train</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
            `;
            
            response.data.forEach(booking => {
                resultsHTML += `
                    <tr>
                        <td>${booking.booking_reference}</td>
                        <td>${booking.passenger_name}</td>
                        <td>${booking.train_name}</td>
                        <td>${formatDate(booking.travel_date)}</td>
                        <td>${getStatusBadge(booking.booking_status)}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" onclick="viewBookingDetail(${booking.id})">
                                View Details
                            </button>
                        </td>
                    </tr>
                `;
            });
            
            resultsHTML += '</tbody></table></div>';
            resultsContainer.innerHTML = resultsHTML;
        }
    } catch (error) {
        showError('booking-search-results', 'Failed to search bookings');
    }
}