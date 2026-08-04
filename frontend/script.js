const API_URL = '/api';

let currentUser = null;
let currentToken = null;

document.addEventListener('DOMContentLoaded', () => {
    // Mobile Menu Toggle
    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');
    
    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });
    }

    // Check Auth State
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
        currentUser = JSON.parse(userStr);
        currentToken = token;
        
        const authNav = document.getElementById('authNavContainer');
        if (authNav) {
            authNav.innerHTML = `
                <div class="d-flex align-items-center gap-1">
                    <span style="font-weight: 600;">Hi, ${currentUser.name}</span>
                    <button id="navLogoutBtn" class="btn btn-secondary" style="padding: 8px 16px;">Logout</button>
                    ${currentUser.role === 'patient' ? '<a href="patient-dashboard.html" class="btn btn-primary" style="padding: 8px 16px;">Dashboard</a>' : ''}
                    ${currentUser.role === 'doctor' ? '<a href="doctor-dashboard.html" class="btn btn-primary" style="padding: 8px 16px;">Dashboard</a>' : ''}
                    ${currentUser.role === 'admin' ? '<a href="admin-dashboard.html" class="btn btn-primary" style="padding: 8px 16px;">Admin Dashboard</a>' : ''}
                </div>
            `;
            
            document.getElementById('navLogoutBtn').addEventListener('click', () => {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.reload();
            });
        }
    }

    // Booking Form Auth Check
    const bookingForm = document.getElementById('bookingForm');
    const bookingAuthMsg = document.getElementById('bookingAuthMsg');
    if (bookingForm && bookingAuthMsg) {
        if (!currentUser || currentUser.role !== 'patient') {
            const inputs = bookingForm.querySelectorAll('input, select, textarea, button');
            inputs.forEach(el => el.disabled = true);
            bookingAuthMsg.style.display = 'block';
        } else {
            bookingForm.addEventListener('submit', handleBookingSubmit);
        }
    }

    // Load Doctors on Homepage
    const doctorsGrid = document.getElementById('doctorsGrid');
    if (doctorsGrid) {
        fetchDoctors();
    }
});

async function fetchDoctors() {
    try {
        const response = await fetch(`${API_URL}/doctors`);
        const doctors = await response.json();
        
        const grid = document.getElementById('doctorsGrid');
        const bookDoctorSelect = document.getElementById('bookDoctor');
        if(grid) grid.innerHTML = '';
        if(bookDoctorSelect) bookDoctorSelect.innerHTML = '<option value="">Select a Doctor</option>';
        
        if(doctors.length === 0) {
            if(grid) grid.innerHTML = '<p>No doctors available at the moment.</p>';
            return;
        }

        const docPhotos = [
            'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=150&h=150&fit=crop&q=80',
            'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&h=150&fit=crop&q=80',
            'https://images.unsplash.com/photo-1594824432258-208316add8b9?w=150&h=150&fit=crop&q=80',
            'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&h=150&fit=crop&q=80'
        ];

        doctors.forEach((doc, index) => {
            const photoUrl = docPhotos[index % docPhotos.length];
            if(grid) {
                const card = document.createElement('div');
                card.className = 'card text-center';
                card.innerHTML = `
                    <div class="avatar mx-auto mb-1" style="width: 80px; height: 80px; margin: 0 auto; margin-bottom: 1rem; padding: 0; overflow: hidden; background: none;">
                        <img src="${photoUrl}" alt="${doc.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='https://ui-avatars.com/api/?name=${doc.name}&background=random'">
                    </div>
                    <h3 class="mb-1">${doc.name}</h3>
                    <p class="text-teal font-weight-bold mb-1">${doc.specialty}</p>
                    <div class="d-flex justify-content-between text-secondary" style="font-size: 0.9rem;">
                        <span><i class="fa-solid fa-briefcase"></i> ${doc.experience}</span>
                        <span><i class="fa-solid fa-star text-warning"></i> ${doc.rating}</span>
                    </div>
                `;
                grid.appendChild(card);
            }
            
            if(bookDoctorSelect) {
                const option = document.createElement('option');
                option.value = doc.id;
                option.textContent = `${doc.name} - ${doc.specialty}`;
                bookDoctorSelect.appendChild(option);
            }
        });
    } catch (error) {
        console.error('Error fetching doctors:', error);
        showToast('Failed to load doctors.', 'error');
    }
}

async function handleBookingSubmit(e) {
    e.preventDefault();
    if (!currentUser || currentUser.role !== 'patient') return;

    const doctor_id = document.getElementById('bookDoctor').value;
    const date = document.getElementById('bookDate').value;
    const time = document.getElementById('bookTime').value;
    const reason = document.getElementById('bookReason').value;

    try {
        const response = await fetch(`${API_URL}/appointments`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({ doctor_id, date, time, reason })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to book appointment');

        showToast('Appointment booked successfully!', 'success');
        document.getElementById('bookingForm').reset();
    } catch(err) {
        showToast(err.message, 'error');
    }
}

// Global Toast Notification Helper
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease reverse forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

window.showToast = showToast;

// --- AI Chatbot & Emergency Frontend Logic ---

document.addEventListener('DOMContentLoaded', () => {
    // 1. Chatbot Controls
    const chatbotFab = document.getElementById('chatbotFab');
    const chatbotWindow = document.getElementById('chatbotWindow');
    const chatbotForm = document.getElementById('chatbotForm');
    const chatbotInput = document.getElementById('chatbotInput');
    const chatbotMessages = document.getElementById('chatbotMessages');
    const chatSuggestions = document.getElementById('chatSuggestions');

    if (chatbotFab && chatbotWindow) {
        chatbotFab.addEventListener('click', () => {
            chatbotWindow.classList.toggle('active');
            chatbotFab.classList.toggle('active');
            if (chatbotWindow.classList.contains('active')) {
                chatbotFab.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                chatbotInput.focus();
            } else {
                chatbotFab.innerHTML = '<i class="fa-solid fa-comment-dots"></i>';
            }
        });
    }

    if (chatbotForm) {
        chatbotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const message = chatbotInput.value.trim();
            if (!message) return;

            // Add user message to UI
            appendChatMessage('user', message);
            chatbotInput.value = '';

            // Show typing indicator
            const typingId = 'typing-' + Date.now();
            const typingHtml = `
                <div class="chat-typing" id="${typingId}">
                    <span></span><span></span><span></span>
                </div>
            `;
            chatbotMessages.insertAdjacentHTML('beforeend', typingHtml);
            chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

            try {
                const response = await fetch(`${API_URL}/chatbot`, {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    },
                    body: JSON.stringify({ message })
                });

                const data = await response.json();
                document.getElementById(typingId).remove();

                if (response.ok) {
                    appendChatMessage('bot', data.reply);
                } else if (response.status === 401) {
                    appendChatMessage('bot', '⚠️ Please login to chat with me.');
                } else {
                    appendChatMessage('bot', 'Sorry, I am having trouble connecting right now.');
                }
            } catch (error) {
                if (document.getElementById(typingId)) document.getElementById(typingId).remove();
                appendChatMessage('bot', 'Network error. Please try again later.');
            }
        });
    }

    // Chat Suggestions
    if (chatSuggestions) {
        chatSuggestions.addEventListener('click', (e) => {
            if (e.target.classList.contains('chat-chip')) {
                chatbotInput.value = e.target.innerText;
                chatbotForm.dispatchEvent(new Event('submit'));
            }
        });
    }

    function appendChatMessage(sender, text) {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msgHtml = `
            <div class="chat-msg ${sender}">
                ${text}
                <span class="chat-time">${time}</span>
            </div>
        `;
        chatbotMessages.insertAdjacentHTML('beforeend', msgHtml);
        chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    }

    // 2. Emergency Controls
    const navEmergencyBtn = document.getElementById('navEmergencyBtn');
    const emergencyModal = document.getElementById('emergencyModal');
    const closeEmergencyModal = document.getElementById('closeEmergencyModal');
    const requestEmergencyBtn = document.getElementById('requestEmergencyBtn');
    const emergencyStatus = document.getElementById('emergencyStatus');

    if (navEmergencyBtn) {
        navEmergencyBtn.addEventListener('click', () => {
            emergencyModal.classList.add('active');
        });
    }

    if (closeEmergencyModal) {
        closeEmergencyModal.addEventListener('click', () => {
            emergencyModal.classList.remove('active');
            // Reset status after closing
            setTimeout(() => {
                emergencyStatus.style.display = 'none';
                document.querySelector('.emergency-actions').style.display = 'flex';
                document.querySelector('.emergency-modal-content h3').innerText = 'Need Immediate Help?';
            }, 300);
        });
    }

    if (requestEmergencyBtn) {
        requestEmergencyBtn.addEventListener('click', async () => {
            const token = localStorage.getItem('token');
            if (!token) {
                showToast('Please login to send an emergency alert.', 'error');
                return;
            }

            requestEmergencyBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
            requestEmergencyBtn.style.pointerEvents = 'none';

            try {
                const response = await fetch(`${API_URL}/emergency`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                const data = await response.json();

                if (response.ok) {
                    document.querySelector('.emergency-actions').style.display = 'none';
                    document.querySelector('.emergency-modal-content h3').innerText = 'Request Sent!';
                    
                    emergencyStatus.innerHTML = `
                        <div class="emergency-alert-banner">
                            <i class="fa-solid fa-circle-check"></i>
                            <div>
                                <p>Emergency Request Logged (#${data.requestId})</p>
                                <small style="color: #15803D;">Status: ${data.status}</small>
                            </div>
                        </div>
                        <div class="card p-3 mt-1" style="background: white; text-align: left;">
                            <p style="font-weight: 600; margin-bottom: 5px;"><i class="fa-solid fa-hospital text-error"></i> Nearest Help:</p>
                            <p class="mb-1">${data.hospital}</p>
                            <p style="font-weight: 600; margin-bottom: 5px;"><i class="fa-solid fa-phone-volume text-success"></i> Quick Dial:</p>
                            <a href="tel:${data.helpline}" class="btn btn-primary btn-sm" style="width: 100%;">Call ${data.helpline}</a>
                        </div>
                    `;
                    emergencyStatus.style.display = 'block';
                    showToast('Emergency alert sent to our team!', 'success');
                } else {
                    showToast(data.error || 'Failed to log emergency', 'error');
                }
            } catch (error) {
                showToast('Network error while sending alert', 'error');
            } finally {
                requestEmergencyBtn.innerHTML = '<i class="fa-solid fa-bell"></i> <div><span class="action-label">Alert FamCare Team</span><span class="action-detail">Notify our medical staff of your situation</span></div>';
                requestEmergencyBtn.style.pointerEvents = 'auto';
            }
        });
    }
});
