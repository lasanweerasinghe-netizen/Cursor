// Customer Concerns Management Functions

let currentConcerns = [];
let currentPage = 1;
let totalPages = 1;

async function loadConcerns(page = 1) {
    showLoading('concerns-list');
    currentPage = page;
    
    try {
        // Build query parameters
        const params = new URLSearchParams({
            page: page.toString(),
            limit: '10'
        });
        
        const statusFilter = document.getElementById('concern-status-filter').value;
        const typeFilter = document.getElementById('concern-type-filter').value;
        const priorityFilter = document.getElementById('concern-priority-filter').value;
        
        if (statusFilter) params.append('status', statusFilter);
        if (typeFilter) params.append('concern_type', typeFilter);
        if (priorityFilter) params.append('priority', priorityFilter);
        
        const response = await makeAPIRequest(`/concerns?${params.toString()}`);
        
        if (response.success) {
            currentConcerns = response.data.concerns;
            totalPages = response.data.pagination.totalPages;
            
            displayConcerns(response.data.concerns);
            displayConcernsPagination(response.data.pagination);
        }
    } catch (error) {
        showError('concerns-list', 'Failed to load concerns');
    }
}

function displayConcerns(concerns) {
    const container = document.getElementById('concerns-list');
    
    if (concerns.length === 0) {
        container.innerHTML = '<div class="text-center text-muted">No concerns found</div>';
        return;
    }
    
    let html = '<div class="table-responsive"><table class="table table-hover">';
    html += `
        <thead>
            <tr>
                <th>Concern ID</th>
                <th>Subject</th>
                <th>Type</th>
                <th>Priority</th>
                <th>Status</th>
                ${hasAnyRole(['customer_service', 'admin']) ? '<th>Customer</th>' : ''}
                <th>Created</th>
                <th>Actions</th>
            </tr>
        </thead>
        <tbody>
    `;
    
    concerns.forEach(concern => {
        html += `
            <tr>
                <td>
                    <span class="badge bg-secondary">${concern.concern_id}</span>
                </td>
                <td>
                    <div class="fw-bold">${concern.subject}</div>
                    ${concern.booking_reference ? `<small class="text-muted">Booking: ${concern.booking_reference}</small>` : ''}
                </td>
                <td>
                    <span class="badge bg-info">${concern.concern_type.replace('_', ' ').toUpperCase()}</span>
                </td>
                <td>${getStatusBadge(concern.priority, 'priority')}</td>
                <td>${getStatusBadge(concern.status)}</td>
                ${hasAnyRole(['customer_service', 'admin']) ? `<td>${concern.customer_name}<br><small class="text-muted">${concern.customer_email}</small></td>` : ''}
                <td>
                    <small>${formatDate(concern.created_at)}</small>
                </td>
                <td>
                    <div class="btn-group-vertical btn-group-sm">
                        <button class="btn btn-outline-primary" onclick="viewConcernDetail(${concern.id})">
                            <i class="fas fa-eye me-1"></i>View
                        </button>
                        ${hasAnyRole(['customer_service', 'admin']) && concern.status !== 'closed' ? `
                            <button class="btn btn-outline-success" onclick="updateConcernStatus(${concern.id}, 'resolved')">
                                <i class="fas fa-check me-1"></i>Resolve
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

function displayConcernsPagination(pagination) {
    const container = document.getElementById('concerns-pagination');
    
    if (pagination.totalPages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let html = '<ul class="pagination justify-content-center">';
    
    // Previous button
    html += `
        <li class="page-item ${pagination.page === 1 ? 'disabled' : ''}">
            <button class="page-link" onclick="loadConcerns(${pagination.page - 1})" ${pagination.page === 1 ? 'disabled' : ''}>
                Previous
            </button>
        </li>
    `;
    
    // Page numbers
    const startPage = Math.max(1, pagination.page - 2);
    const endPage = Math.min(pagination.totalPages, pagination.page + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        html += `
            <li class="page-item ${i === pagination.page ? 'active' : ''}">
                <button class="page-link" onclick="loadConcerns(${i})">${i}</button>
            </li>
        `;
    }
    
    // Next button
    html += `
        <li class="page-item ${pagination.page === pagination.totalPages ? 'disabled' : ''}">
            <button class="page-link" onclick="loadConcerns(${pagination.page + 1})" ${pagination.page === pagination.totalPages ? 'disabled' : ''}>
                Next
            </button>
        </li>
    `;
    
    html += '</ul>';
    container.innerHTML = html;
}

async function submitConcern() {
    const bookingId = document.getElementById('concern-booking').value;
    const concernType = document.getElementById('concern-type').value;
    const priority = document.getElementById('concern-priority').value;
    const subject = document.getElementById('concern-subject').value;
    const description = document.getElementById('concern-description').value;
    
    if (!concernType || !subject || !description) {
        showNotification('Please fill in all required fields', 'error');
        return;
    }
    
    try {
        const response = await makeAPIRequest('/concerns', {
            method: 'POST',
            body: {
                booking_id: bookingId || null,
                concern_type: concernType,
                priority: priority,
                subject: subject,
                description: description
            }
        });
        
        if (response.success) {
            showNotification('Concern submitted successfully', 'success');
            
            // Close modal and clear form
            const modal = bootstrap.Modal.getInstance(document.getElementById('newConcernModal'));
            modal.hide();
            
            document.getElementById('new-concern-form').reset();
            
            // Reload concerns if on concerns page
            if (document.getElementById('concerns-section').style.display !== 'none') {
                loadConcerns();
            }
        }
    } catch (error) {
        showNotification(error.message || 'Failed to submit concern', 'error');
    }
}

async function viewConcernDetail(concernId) {
    try {
        const response = await makeAPIRequest(`/concerns/${concernId}`);
        
        if (response.success) {
            displayConcernDetailModal(response.data.concern, response.data.messages);
        }
    } catch (error) {
        showNotification('Failed to load concern details', 'error');
    }
}

function displayConcernDetailModal(concern, messages) {
    const modal = document.getElementById('concernDetailModal');
    const title = document.getElementById('concern-detail-title');
    const body = document.getElementById('concern-detail-body');
    
    title.innerHTML = `
        <i class="fas fa-exclamation-circle me-2"></i>
        ${concern.subject} 
        <span class="badge bg-secondary ms-2">${concern.concern_id}</span>
    `;
    
    let bodyHTML = `
        <div class="row mb-4">
            <div class="col-md-8">
                <div class="card">
                    <div class="card-header">
                        <h6>Concern Information</h6>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-6">
                                <strong>Type:</strong> ${concern.concern_type.replace('_', ' ').toUpperCase()}<br>
                                <strong>Priority:</strong> ${getStatusBadge(concern.priority, 'priority')}<br>
                                <strong>Status:</strong> ${getStatusBadge(concern.status)}<br>
                                ${concern.booking_reference ? `<strong>Booking:</strong> ${concern.booking_reference}<br>` : ''}
                            </div>
                            <div class="col-md-6">
                                <strong>Customer:</strong> ${concern.customer_name}<br>
                                <strong>Email:</strong> ${concern.customer_email}<br>
                                <strong>Created:</strong> ${formatDate(concern.created_at)}<br>
                                ${concern.assigned_to_name ? `<strong>Assigned to:</strong> ${concern.assigned_to_name}<br>` : ''}
                            </div>
                        </div>
                        
                        ${concern.train_name ? `
                            <hr>
                            <h6>Related Booking Details</h6>
                            <p><strong>Train:</strong> ${concern.train_name} (${concern.train_number})</p>
                            <p><strong>Route:</strong> ${concern.source_station} → ${concern.destination_station}</p>
                            <p><strong>Travel Date:</strong> ${formatDate(concern.travel_date)}</p>
                        ` : ''}
                        
                        ${concern.resolution ? `
                            <hr>
                            <h6>Resolution</h6>
                            <div class="alert alert-success">${concern.resolution}</div>
                        ` : ''}
                    </div>
                </div>
            </div>
            
            <div class="col-md-4">
                ${hasAnyRole(['customer_service', 'admin']) ? `
                    <div class="card">
                        <div class="card-header">
                            <h6>Actions</h6>
                        </div>
                        <div class="card-body">
                            <div class="d-grid gap-2">
                                ${concern.status !== 'resolved' && concern.status !== 'closed' ? `
                                    <button class="btn btn-success btn-sm" onclick="showResolveModal(${concern.id})">
                                        <i class="fas fa-check me-1"></i>Resolve Concern
                                    </button>
                                ` : ''}
                                
                                ${concern.status === 'open' ? `
                                    <button class="btn btn-primary btn-sm" onclick="updateConcernStatus(${concern.id}, 'in_progress')">
                                        <i class="fas fa-play me-1"></i>Start Working
                                    </button>
                                ` : ''}
                                
                                ${concern.concern_type === 'refund_request' && concern.booking_id ? `
                                    <button class="btn btn-warning btn-sm" onclick="initiateRefund(${concern.booking_id}, ${concern.id})">
                                        <i class="fas fa-money-bill me-1"></i>Process Refund
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
        
        <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h6>Messages</h6>
                <button class="btn btn-sm btn-primary" onclick="showAddMessageForm(${concern.id})">
                    <i class="fas fa-reply me-1"></i>Reply
                </button>
            </div>
            <div class="card-body">
                <div class="timeline">
    `;
    
    messages.forEach(message => {
        const isCustomer = message.message_type === 'customer';
        const isSystem = message.message_type === 'system';
        
        bodyHTML += `
            <div class="timeline-item">
                <div class="timeline-content ${isSystem ? 'alert alert-info' : ''}">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <div>
                            <strong>${message.sender_name}</strong>
                            <span class="badge ${isCustomer ? 'bg-primary' : isSystem ? 'bg-info' : 'bg-success'} ms-2">
                                ${message.message_type.toUpperCase()}
                            </span>
                        </div>
                        <small class="text-muted">${formatDate(message.created_at)}</small>
                    </div>
                    <p class="mb-0">${message.message}</p>
                </div>
            </div>
        `;
    });
    
    bodyHTML += `
                </div>
                
                <div id="add-message-form" style="display: none;" class="mt-3">
                    <div class="border-top pt-3">
                        <h6>Add Message</h6>
                        <textarea class="form-control mb-2" id="new-message-text" rows="3" placeholder="Type your message..."></textarea>
                        ${hasAnyRole(['customer_service', 'admin']) ? `
                            <div class="form-check mb-2">
                                <input class="form-check-input" type="checkbox" id="internal-note">
                                <label class="form-check-label" for="internal-note">
                                    Internal note (not visible to customer)
                                </label>
                            </div>
                        ` : ''}
                        <div class="d-flex gap-2">
                            <button class="btn btn-primary" onclick="addMessage(${concern.id})">
                                <i class="fas fa-paper-plane me-1"></i>Send
                            </button>
                            <button class="btn btn-secondary" onclick="hideAddMessageForm()">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    body.innerHTML = bodyHTML;
    
    const bootstrapModal = new bootstrap.Modal(modal);
    bootstrapModal.show();
}

function showAddMessageForm(concernId) {
    document.getElementById('add-message-form').style.display = 'block';
    document.getElementById('new-message-text').focus();
}

function hideAddMessageForm() {
    document.getElementById('add-message-form').style.display = 'none';
    document.getElementById('new-message-text').value = '';
}

async function addMessage(concernId) {
    const messageText = document.getElementById('new-message-text').value;
    const isInternal = hasAnyRole(['customer_service', 'admin']) && 
                      document.getElementById('internal-note')?.checked;
    
    if (!messageText.trim()) {
        showNotification('Please enter a message', 'error');
        return;
    }
    
    try {
        const response = await makeAPIRequest(`/concerns/${concernId}/messages`, {
            method: 'POST',
            body: {
                message: messageText,
                is_internal: isInternal
            }
        });
        
        if (response.success) {
            showNotification('Message sent successfully', 'success');
            hideAddMessageForm();
            
            // Reload concern details
            viewConcernDetail(concernId);
        }
    } catch (error) {
        showNotification(error.message || 'Failed to send message', 'error');
    }
}

async function updateConcernStatus(concernId, status, resolution = null) {
    try {
        const response = await makeAPIRequest(`/concerns/${concernId}/status`, {
            method: 'PUT',
            body: {
                status: status,
                resolution: resolution
            }
        });
        
        if (response.success) {
            showNotification(`Concern status updated to ${status}`, 'success');
            
            // Close any open modals
            const modals = document.querySelectorAll('.modal.show');
            modals.forEach(modal => {
                const bootstrapModal = bootstrap.Modal.getInstance(modal);
                if (bootstrapModal) bootstrapModal.hide();
            });
            
            // Reload concerns list
            loadConcerns(currentPage);
        }
    } catch (error) {
        showNotification(error.message || 'Failed to update concern status', 'error');
    }
}

function showResolveModal(concernId) {
    const modalHTML = `
        <div class="modal fade" id="resolveModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-check-circle me-2"></i>Resolve Concern
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <label for="resolution-text" class="form-label">Resolution Details</label>
                            <textarea class="form-control" id="resolution-text" rows="4" 
                                      placeholder="Describe how the concern was resolved..." required></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-success" onclick="resolveConcern(${concernId})">
                            <i class="fas fa-check me-1"></i>Mark as Resolved
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal if any
    const existing = document.getElementById('resolveModal');
    if (existing) existing.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modal = new bootstrap.Modal(document.getElementById('resolveModal'));
    modal.show();
}

async function resolveConcern(concernId) {
    const resolution = document.getElementById('resolution-text').value;
    
    if (!resolution.trim()) {
        showNotification('Please provide resolution details', 'error');
        return;
    }
    
    await updateConcernStatus(concernId, 'resolved', resolution);
}