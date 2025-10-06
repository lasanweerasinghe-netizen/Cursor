// Refunds Management Functions

async function loadRefunds(page = 1) {
    showLoading('refunds-list');
    
    try {
        const response = await makeAPIRequest(`/refunds?page=${page}`);
        
        if (response.success) {
            displayRefunds(response.data.refunds);
        }
    } catch (error) {
        showError('refunds-list', 'Failed to load refunds');
    }
}

function displayRefunds(refunds) {
    const container = document.getElementById('refunds-list');
    
    if (refunds.length === 0) {
        container.innerHTML = '<div class="text-center text-muted">No refunds found</div>';
        return;
    }
    
    let html = '<div class="table-responsive"><table class="table table-hover">';
    html += `
        <thead>
            <tr>
                <th>Refund ID</th>
                <th>Booking Reference</th>
                <th>Passenger</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Requested Date</th>
                <th>Actions</th>
            </tr>
        </thead>
        <tbody>
    `;
    
    refunds.forEach(refund => {
        html += `
            <tr>
                <td><span class="badge bg-secondary">${refund.refund_id}</span></td>
                <td>${refund.booking_reference}</td>
                <td>${refund.requested_by_name}</td>
                <td>${formatCurrency(refund.final_amount)}</td>
                <td>${getStatusBadge(refund.refund_status)}</td>
                <td>${formatDate(refund.requested_at)}</td>
                <td>
                    <button class="btn btn-sm btn-outline-primary" onclick="viewRefundDetail(${refund.id})">
                        <i class="fas fa-eye me-1"></i>View
                    </button>
                    ${hasAnyRole(['customer_service', 'admin']) && refund.refund_status === 'requested' ? `
                        <button class="btn btn-sm btn-outline-success ms-1" onclick="processRefund(${refund.id}, 'approved')">
                            <i class="fas fa-check me-1"></i>Approve
                        </button>
                    ` : ''}
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

async function processRefund(refundId, status) {
    try {
        const response = await makeAPIRequest(`/refunds/${refundId}/process`, {
            method: 'PUT',
            body: { status }
        });
        
        if (response.success) {
            showNotification(`Refund ${status} successfully`, 'success');
            loadRefunds();
        }
    } catch (error) {
        showNotification(error.message || 'Failed to process refund', 'error');
    }
}

// Trains Management Functions
async function loadTrains() {
    showLoading('trains-list');
    
    try {
        const response = await makeAPIRequest('/trains');
        
        if (response.success) {
            displayTrains(response.data);
        }
    } catch (error) {
        showError('trains-list', 'Failed to load trains');
    }
}

function displayTrains(trains) {
    const container = document.getElementById('trains-list');
    
    if (trains.length === 0) {
        container.innerHTML = '<div class="text-center text-muted">No trains found</div>';
        return;
    }
    
    let html = '';
    
    trains.forEach(train => {
        html += `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-md-8">
                            <h5 class="card-title mb-1">
                                ${train.train_name} 
                                <span class="badge bg-primary">${train.train_number}</span>
                                ${getStatusBadge(train.status)}
                            </h5>
                            <p class="text-muted mb-2">
                                <i class="fas fa-route me-1"></i>
                                ${train.source_station} → ${train.destination_station}
                            </p>
                            <div class="row">
                                <div class="col-sm-6">
                                    <small class="text-muted">
                                        <i class="fas fa-clock me-1"></i>
                                        Departure: ${train.departure_time} | Arrival: ${train.arrival_time}
                                    </small>
                                </div>
                                <div class="col-sm-6">
                                    <small class="text-muted">
                                        <i class="fas fa-users me-1"></i>
                                        Available: ${train.available_seats}/${train.total_seats} seats
                                    </small>
                                </div>
                            </div>
                            <div class="mt-2">
                                ${generateStars(train.avg_rating)} 
                                <span class="text-muted">(${train.review_count} reviews)</span>
                            </div>
                        </div>
                        <div class="col-md-4 text-end">
                            <h4 class="text-primary mb-2">${formatCurrency(train.ticket_price)}</h4>
                            <button class="btn btn-outline-primary btn-sm" onclick="viewTrainDetail(${train.id})">
                                <i class="fas fa-info-circle me-1"></i>Details
                            </button>
                            ${train.status_updates && train.status_updates.length > 0 ? `
                                <div class="mt-2">
                                    <span class="badge bg-warning">
                                        <i class="fas fa-exclamation-triangle me-1"></i>
                                        Recent Update
                                    </span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

async function searchTrains() {
    const source = document.getElementById('train-source').value;
    const destination = document.getElementById('train-destination').value;
    
    if (!source && !destination) {
        loadTrains();
        return;
    }
    
    showLoading('trains-list');
    
    try {
        const params = new URLSearchParams();
        if (source) params.append('from', source);
        if (destination) params.append('to', destination);
        
        const response = await makeAPIRequest(`/trains/search/routes?${params.toString()}`);
        
        if (response.success) {
            displayTrains(response.data);
        }
    } catch (error) {
        showError('trains-list', 'Failed to search trains');
    }
}

// Reviews Management Functions
async function loadReviews() {
    showLoading('reviews-list');
    
    try {
        const response = await makeAPIRequest('/reviews');
        
        if (response.success) {
            displayReviews(response.data.reviews);
        }
    } catch (error) {
        showError('reviews-list', 'Failed to load reviews');
    }
}

function displayReviews(reviews) {
    const container = document.getElementById('reviews-list');
    
    if (reviews.length === 0) {
        container.innerHTML = '<div class="text-center text-muted">No reviews found</div>';
        return;
    }
    
    let html = '';
    
    reviews.forEach(review => {
        html += `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-8">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <div>
                                    <h6 class="mb-0">${review.review_title || 'Train Review'}</h6>
                                    <small class="text-muted">by ${review.reviewer_name}</small>
                                </div>
                                <div class="text-end">
                                    ${generateStars(review.rating)}
                                    ${review.is_verified ? '<i class="fas fa-check-circle text-success ms-1" title="Verified Review"></i>' : ''}
                                </div>
                            </div>
                            
                            <p class="mb-2">${review.review_text || 'No review text provided'}</p>
                            
                            <div class="row text-center">
                                <div class="col-4">
                                    <small class="text-muted">Service</small><br>
                                    ${review.service_rating ? generateStars(review.service_rating) : '-'}
                                </div>
                                <div class="col-4">
                                    <small class="text-muted">Cleanliness</small><br>
                                    ${review.cleanliness_rating ? generateStars(review.cleanliness_rating) : '-'}
                                </div>
                                <div class="col-4">
                                    <small class="text-muted">Punctuality</small><br>
                                    ${review.punctuality_rating ? generateStars(review.punctuality_rating) : '-'}
                                </div>
                            </div>
                        </div>
                        
                        <div class="col-md-4">
                            <div class="text-muted small">
                                <strong>Train:</strong> ${review.train_name}<br>
                                <strong>Route:</strong> ${review.source_station} → ${review.destination_station}<br>
                                <strong>Date:</strong> ${formatDate(review.created_at)}
                                ${review.booking_reference ? `<br><strong>Booking:</strong> ${review.booking_reference}` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Booking management functions
async function viewBookingDetail(bookingId) {
    try {
        const response = await makeAPIRequest(`/bookings/${bookingId}`);
        
        if (response.success) {
            displayBookingDetailModal(response.data);
        }
    } catch (error) {
        showNotification('Failed to load booking details', 'error');
    }
}

function displayBookingDetailModal(booking) {
    // Create and show booking detail modal
    const modalHTML = `
        <div class="modal fade" id="bookingDetailModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-ticket-alt me-2"></i>
                            Booking Details - ${booking.booking_reference}
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="row mb-3">
                            <div class="col-md-6">
                                <h6>Booking Information</h6>
                                <p><strong>Reference:</strong> ${booking.booking_reference}</p>
                                <p><strong>Status:</strong> ${getStatusBadge(booking.booking_status)}</p>
                                <p><strong>Amount:</strong> ${formatCurrency(booking.total_amount)}</p>
                                <p><strong>Booked:</strong> ${formatDate(booking.created_at)}</p>
                            </div>
                            <div class="col-md-6">
                                <h6>Passenger Details</h6>
                                <p><strong>Name:</strong> ${booking.passenger_name}</p>
                                <p><strong>Email:</strong> ${booking.passenger_email || 'N/A'}</p>
                                <p><strong>Phone:</strong> ${booking.passenger_phone || 'N/A'}</p>
                            </div>
                        </div>
                        
                        <div class="row mb-3">
                            <div class="col-12">
                                <h6>Journey Details</h6>
                                <p><strong>Train:</strong> ${booking.train_name} (${booking.train_number})</p>
                                <p><strong>Route:</strong> ${booking.source_station} → ${booking.destination_station}</p>
                                <p><strong>Date:</strong> ${formatDate(booking.travel_date)}</p>
                                <p><strong>Time:</strong> ${booking.departure_time} - ${booking.arrival_time}</p>
                                ${booking.seat_numbers ? `<p><strong>Seats:</strong> ${Array.isArray(booking.seat_numbers) ? booking.seat_numbers.join(', ') : booking.seat_numbers}</p>` : ''}
                            </div>
                        </div>
                        
                        ${booking.concerns && booking.concerns.length > 0 ? `
                            <div class="mb-3">
                                <h6>Related Concerns</h6>
                                ${booking.concerns.map(concern => `
                                    <div class="border p-2 mb-2 rounded">
                                        <strong>${concern.subject}</strong> - ${getStatusBadge(concern.status)}<br>
                                        <small class="text-muted">${formatDate(concern.created_at)}</small>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                        
                        ${booking.refunds && booking.refunds.length > 0 ? `
                            <div class="mb-3">
                                <h6>Refund Requests</h6>
                                ${booking.refunds.map(refund => `
                                    <div class="border p-2 mb-2 rounded">
                                        <strong>${refund.refund_id}</strong> - ${getStatusBadge(refund.refund_status)}<br>
                                        <strong>Amount:</strong> ${formatCurrency(refund.final_amount)}<br>
                                        <small class="text-muted">${formatDate(refund.requested_at)}</small>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                        ${booking.booking_status === 'confirmed' ? `
                            <button type="button" class="btn btn-warning" onclick="requestRefund(${booking.id})">
                                <i class="fas fa-money-bill me-1"></i>Request Refund
                            </button>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal if any
    const existing = document.getElementById('bookingDetailModal');
    if (existing) existing.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modal = new bootstrap.Modal(document.getElementById('bookingDetailModal'));
    modal.show();
}

async function requestRefund(bookingId) {
    // Show refund request modal
    const modalHTML = `
        <div class="modal fade" id="refundRequestModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-money-bill-wave me-2"></i>Request Refund
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <label for="refund-reason" class="form-label">Refund Reason</label>
                            <textarea class="form-control" id="refund-reason" rows="3" 
                                      placeholder="Please explain why you're requesting a refund..." required></textarea>
                        </div>
                        
                        <div class="alert alert-info">
                            <i class="fas fa-info-circle me-2"></i>
                            Refund amount will be calculated based on our cancellation policy. 
                            Processing fees may apply depending on how close to departure date you are cancelling.
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="submitRefundRequest(${bookingId})">
                            <i class="fas fa-paper-plane me-1"></i>Submit Request
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal if any
    const existing = document.getElementById('refundRequestModal');
    if (existing) existing.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modal = new bootstrap.Modal(document.getElementById('refundRequestModal'));
    modal.show();
}

async function submitRefundRequest(bookingId) {
    const reason = document.getElementById('refund-reason').value;
    
    if (!reason.trim()) {
        showNotification('Please provide a reason for the refund', 'error');
        return;
    }
    
    try {
        const response = await makeAPIRequest('/refunds', {
            method: 'POST',
            body: {
                booking_id: bookingId,
                refund_reason: reason
            }
        });
        
        if (response.success) {
            showNotification('Refund request submitted successfully', 'success');
            
            // Close modals
            const modals = document.querySelectorAll('.modal.show');
            modals.forEach(modal => {
                const bootstrapModal = bootstrap.Modal.getInstance(modal);
                if (bootstrapModal) bootstrapModal.hide();
            });
        }
    } catch (error) {
        showNotification(error.message || 'Failed to submit refund request', 'error');
    }
}