const API_URL = '/api';

document.addEventListener('DOMContentLoaded', () => {
    // 1. Auth Check
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    if (!token || !userStr) {
        window.location.href = 'login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.role !== 'patient') {
        alert('Access denied. Patients only.');
        window.location.href = 'index.html';
        return;
    }

    // 2. Init UI
    document.getElementById('welcomeName').innerText = user.name;
    document.getElementById('avatarInitial').innerText = user.name.charAt(0).toUpperCase();

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    });

    // SPA Navigation
    const navLinks = document.querySelectorAll('.sidebar-nav a[data-section]');
    const sections = document.querySelectorAll('.spa-section');
    const pageTitle = document.getElementById('pageTitle');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            if(link.getAttribute('id') === 'logoutBtn') return;
            e.preventDefault();
            navLinks.forEach(nav => {
                if(nav.id !== 'logoutBtn') nav.classList.remove('active');
            });
            link.classList.add('active');

            const sectionId = link.getAttribute('data-section');
            if(sectionId) {
                sections.forEach(sec => sec.style.display = 'none');
                const targetSec = document.getElementById(sectionId);
                if(targetSec) targetSec.style.display = 'block';
                pageTitle.innerText = link.innerText;

                // Load Data
                if (sectionId === 'appointments') loadAppointments();
                if (sectionId === 'records') loadRecords();
            }
        });
    });

    // Modal Logic Hookup
    window.openModal = function(title, content) {
        document.getElementById('modalTitle').innerText = title;
        document.getElementById('modalBody').innerHTML = content;
        document.getElementById('actionModal').classList.add('active');
    };

    const closeModal = () => document.getElementById('actionModal').classList.remove('active');
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('closeModalBtn2').addEventListener('click', closeModal);
    document.getElementById('actionModal').addEventListener('click', (e) => {
        if(e.target.id === 'actionModal') closeModal();
    });

    // Initial Load
    loadAppointments();

    async function loadAppointments() {
        try {
            const res = await fetch(`${API_URL}/appointments`, { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            const appts = await res.json();
            
            const tbody = document.getElementById('appointmentsTableBody');
            tbody.innerHTML = '';
            
            if(appts.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No appointments found.</td></tr>';
                return;
            }

            appts.forEach(a => {
                const statusClass = a.status === 'Confirmed' ? 'status-confirmed' : 'status-pending';
                tbody.innerHTML += `
                    <tr>
                        <td style="font-weight:600;">${a.date}</td>
                        <td>${a.time}</td>
                        <td>${a.doctorName}</td>
                        <td>
                            <span class="status-badge ${statusClass}">${a.status}</span>
                        </td>
                    </tr>
                `;
            });
        } catch(e) { console.error('Error loading appointments', e); }
    }

    async function loadRecords() {
        try {
            const res = await fetch(`${API_URL}/records`, { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            const records = await res.json();
            
            const grid = document.getElementById('recordsGrid');
            grid.innerHTML = '';
            
            if(records.length === 0) {
                grid.innerHTML = '<p>No records found.</p>';
                return;
            }

            records.forEach(r => {
                grid.innerHTML += `
                    <div class="card p-3" style="border: 1px solid var(--border-color); box-shadow: none;">
                        <h4 class="mb-1">${r.type}</h4>
                        <p class="text-secondary mb-1" style="font-size: 0.9rem;">Doctor: <strong>${r.doctorName || 'Self uploaded'}</strong></p>
                        <p class="mb-1">${r.description || 'No description'}</p>
                        <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 10px 0;">
                        <div class="d-flex justify-content-between align-items-center">
                            <small>${r.date}</small>
                            ${r.file_url ? `<a href="${API_URL.replace('/api', '')}/${r.file_url}" target="_blank" class="text-teal" style="font-weight:600; text-decoration:none;"><i class="fa-solid fa-file-pdf"></i> View PDF</a>` : ''}
                        </div>
                    </div>
                `;
            });
        } catch(e) { console.error('Error loading records', e); }
    }
    
    // PDF Upload Form Submission
    const uploadForm = document.getElementById('uploadRecordForm');
    if(uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(uploadForm);
            try {
                const response = await fetch(`${API_URL}/records/upload`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: formData
                });
                const result = await response.json();
                if(response.ok) {
                    alert('Record uploaded successfully');
                    uploadForm.reset();
                    document.getElementById('uploadModal').classList.remove('active');
                    loadRecords();
                } else {
                    alert(result.error || 'Upload failed');
                }
            } catch (err) {
                console.error(err);
                alert('Upload failed');
            }
        });
    }
    
    // Open Upload Modal logic
    document.getElementById('btnUploadRecord')?.addEventListener('click', () => {
        document.getElementById('uploadModal').classList.add('active');
    });
    
    document.getElementById('closeUploadModalBtn')?.addEventListener('click', () => {
        document.getElementById('uploadModal').classList.remove('active');
    });
});

// Toast notification helper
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

// --- AI Chatbot & Emergency Dashboard Logic ---

document.addEventListener('DOMContentLoaded', () => {
    // 1. Chatbot Controls
    const chatbotFab = document.getElementById('chatbotFab');
    const chatbotWindow = document.getElementById('chatbotWindow');
    const chatbotForm = document.getElementById('chatbotForm');
    const chatbotInput = document.getElementById('chatbotInput');
    const chatbotMessages = document.getElementById('chatbotMessages');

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

            appendChatMessage('user', message);
            chatbotInput.value = '';

            const typingId = 'typing-' + Date.now();
            chatbotMessages.insertAdjacentHTML('beforeend', `<div class="chat-typing" id="${typingId}"><span></span><span></span><span></span></div>`);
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
                } else {
                    appendChatMessage('bot', 'Sorry, I am having trouble connecting right now.');
                }
            } catch (error) {
                if (document.getElementById(typingId)) document.getElementById(typingId).remove();
                appendChatMessage('bot', 'Network error. Please try again later.');
            }
        });
    }

    function appendChatMessage(sender, text) {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msgHtml = `<div class="chat-msg ${sender}">${text}<span class="chat-time">${time}</span></div>`;
        chatbotMessages.insertAdjacentHTML('beforeend', msgHtml);
        chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    }

    // 2. Emergency Controls
    const sidebarEmergencyBtn = document.getElementById('sidebarEmergencyBtn');
    const emergencyModal = document.getElementById('emergencyModal');
    const closeEmergencyModal = document.getElementById('closeEmergencyModal');
    const requestEmergencyBtn = document.getElementById('requestEmergencyBtn');
    const emergencyStatus = document.getElementById('emergencyStatus');

    if (sidebarEmergencyBtn) {
        sidebarEmergencyBtn.addEventListener('click', () => {
            emergencyModal.classList.add('active');
        });
    }

    if (closeEmergencyModal) {
        closeEmergencyModal.addEventListener('click', () => {
            emergencyModal.classList.remove('active');
            setTimeout(() => {
                emergencyStatus.style.display = 'none';
                document.querySelector('.emergency-actions').style.display = 'flex';
            }, 300);
        });
    }

    if (requestEmergencyBtn) {
        requestEmergencyBtn.addEventListener('click', async () => {
            const token = localStorage.getItem('token');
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
                    emergencyStatus.innerHTML = `
                        <div class="emergency-alert-banner">
                            <i class="fa-solid fa-circle-check"></i>
                            <div>
                                <p>Emergency Request Logged (#${data.requestId})</p>
                                <small style="color: #15803D;">Status: ${data.status}</small>
                            </div>
                        </div>
                    `;
                    emergencyStatus.style.display = 'block';
                    showToast('Emergency alert sent!', 'success');
                } else {
                    showToast(data.error || 'Failed to log emergency', 'error');
                }
            } catch (error) {
                showToast('Network error', 'error');
            } finally {
                requestEmergencyBtn.innerHTML = '<i class="fa-solid fa-bell"></i> <div><span class="action-label">Alert FamCare Team</span><span class="action-detail">Notify our medical staff of your situation</span></div>';
                requestEmergencyBtn.style.pointerEvents = 'auto';
            }
        });
    }
});
