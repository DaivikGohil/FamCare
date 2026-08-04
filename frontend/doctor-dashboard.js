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
    if (user.role !== 'doctor') {
        alert('Access denied. Doctors only.');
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

    // 3. SPA Navigation
    const navLinks = document.querySelectorAll('.sidebar-nav a[data-section]');
    const sections = document.querySelectorAll('.spa-section');
    const pageTitle = document.getElementById('pageTitle');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navLinks.forEach(nav => nav.classList.remove('active'));
            link.classList.add('active');

            const sectionId = link.getAttribute('data-section');
            sections.forEach(sec => sec.style.display = 'none');
            document.getElementById(sectionId).style.display = 'block';
            
            pageTitle.innerText = link.innerText;

            // Load data based on section
            if (sectionId === 'dashboard') loadDashboardData();
            if (sectionId === 'patients') loadPatients();
            if (sectionId === 'appointments') loadAppointments();
            if (sectionId === 'records') loadRecords();
        });
    });

            // Modal Logic Hookup
            window.openModal = function(title, content) {
                document.getElementById('modalTitle').innerText = title;
                document.getElementById('actionModalBody').innerHTML = content;
                document.getElementById('actionModal').classList.add('active');
            };

            const closeModal = () => document.getElementById('actionModal').classList.remove('active');
            document.getElementById('closeModalBtn').addEventListener('click', closeModal);
            document.getElementById('closeModalBtn2').addEventListener('click', closeModal);

            document.getElementById('actionModal').addEventListener('click', (e) => {
                if(e.target.id === 'actionModal') closeModal();
            });

            // Initialize Dashboard Data
            loadDashboardData();

    // 4. Data Loading Functions
    async function loadDashboardData() {
        try {
            const headers = { 'Authorization': `Bearer ${token}` };
            
            const [ptsRes, apptsRes, recsRes] = await Promise.all([
                fetch(`${API_URL}/patients`, { headers }),
                fetch(`${API_URL}/appointments`, { headers }),
                fetch(`${API_URL}/records`, { headers })
            ]);

            const pts = await ptsRes.json();
            const appts = await apptsRes.json();
            const recs = await recsRes.json();

            document.getElementById('statPatients').innerText = pts.length || 0;
            document.getElementById('statAppointments').innerText = appts.length || 0;
            document.getElementById('statRecords').innerText = recs.length || 0;
        } catch(e) {
            console.error('Error loading dashboard stats', e);
        }
    }

    async function loadPatients() {
        const tbody = document.getElementById('patientsTableBody');
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">Loading...</td></tr>';

        try {
            const res = await fetch(`${API_URL}/patients`, { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            const patients = await res.json();
            
            tbody.innerHTML = '';
            
            if(patients.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No patients found.</td></tr>';
                return;
            }

            patients.forEach(p => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>#${p.id}</td>
                    <td style="font-weight: 600;">${p.name}</td>
                    <td>${p.email}</td>
                    <td><button class="btn btn-secondary view-profile-btn" data-id="${p.id}" style="padding: 4px 12px; font-size: 0.85rem;">View Profile</button></td>
                `;
                tbody.appendChild(tr);
            });

            // Attach profile view listeners
            document.querySelectorAll('.view-profile-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const patientId = e.currentTarget.getAttribute('data-id');
                    viewPatientProfile(patientId);
                });
            });
        } catch(e) { showToast('Error loading patients', 'error'); }
    }

    async function viewPatientProfile(patientId) {
        // Show loading state in modal
        openModal('Patient Profile', '<p style="text-align:center; color: var(--text-secondary);">Loading profile...</p>');

        try {
            const res = await fetch(`${API_URL}/patients/${patientId}/profile`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Failed to load profile');
            const profile = await res.json();

            // Build appointment history HTML
            let appointmentsHTML = '';
            if (profile.appointments && profile.appointments.length > 0) {
                appointmentsHTML = `
                    <table style="width:100%; font-size: 0.85rem; margin-top: 8px;">
                        <thead>
                            <tr>
                                <th style="padding: 8px;">Date</th>
                                <th style="padding: 8px;">Time</th>
                                <th style="padding: 8px;">Reason</th>
                                <th style="padding: 8px;">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${profile.appointments.map(a => `
                                <tr>
                                    <td style="padding: 8px; font-weight:600;">${a.date}</td>
                                    <td style="padding: 8px;">${a.time}</td>
                                    <td style="padding: 8px;">${a.reason || '—'}</td>
                                    <td style="padding: 8px;">
                                        <span class="status-badge ${a.status === 'Confirmed' ? 'status-confirmed' : 'status-pending'}">${a.status}</span>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
            } else {
                appointmentsHTML = '<p style="color: var(--text-secondary); font-size: 0.9rem;">No appointments yet.</p>';
            }

            // Build records HTML
            let recordsHTML = '';
            if (profile.records && profile.records.length > 0) {
                recordsHTML = profile.records.map(r => `
                    <div style="padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; margin-top: 8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <strong>${r.type}</strong>
                            <small style="color: var(--text-secondary);">${r.date}</small>
                        </div>
                        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 4px;">${r.description || 'No description'}</p>
                        ${r.file_url ? `<a href="${API_URL.replace('/api', '')}/${r.file_url}" target="_blank" class="text-teal" style="font-size:0.85rem; font-weight:600; text-decoration:none;"><i class="fa-solid fa-file-pdf"></i> View PDF</a>` : ''}
                    </div>
                `).join('');
            } else {
                recordsHTML = '<p style="color: var(--text-secondary); font-size: 0.9rem;">No medical records.</p>';
            }

            // Build full modal content
            const joinedDate = profile.created_at ? profile.created_at.split('T')[0] : 'Unknown';
            const content = `
                <div style="display:flex; align-items:center; gap:16px; margin-bottom:20px; padding-bottom:16px; border-bottom: 1px solid var(--border-color);">
                    <div class="avatar" style="width:56px; height:56px; font-size:1.4rem;">${profile.name.charAt(0).toUpperCase()}</div>
                    <div>
                        <h3 style="margin:0; font-size:1.2rem;">${profile.name}</h3>
                        <p style="margin:0; font-size:0.9rem; color: var(--text-secondary);"><i class="fa-solid fa-envelope" style="margin-right:6px;"></i>${profile.email}</p>
                        <p style="margin:0; font-size:0.85rem; color: var(--text-secondary);"><i class="fa-solid fa-calendar" style="margin-right:6px;"></i>Joined: ${joinedDate}</p>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:20px;">
                    <div style="background:var(--bg-soft); padding:14px; border-radius:10px; text-align:center;">
                        <h2 style="margin:0; color: var(--accent-blue);">${profile.appointments ? profile.appointments.length : 0}</h2>
                        <small style="color: var(--text-secondary);">Appointments</small>
                    </div>
                    <div style="background:var(--bg-soft); padding:14px; border-radius:10px; text-align:center;">
                        <h2 style="margin:0; color: var(--primary-teal);">${profile.records ? profile.records.length : 0}</h2>
                        <small style="color: var(--text-secondary);">Records</small>
                    </div>
                </div>

                <h4 style="margin-bottom:8px;"><i class="fa-solid fa-calendar-check" style="color: var(--accent-blue); margin-right:8px;"></i>Appointment History</h4>
                ${appointmentsHTML}

                <h4 style="margin-top:20px; margin-bottom:8px;"><i class="fa-solid fa-file-medical" style="color: var(--primary-teal); margin-right:8px;"></i>Medical Records</h4>
                ${recordsHTML}
            `;

            openModal('Patient Profile', content);
        } catch(e) {
            openModal('Patient Profile', '<p style="color: var(--error);">Failed to load patient profile.</p>');
            console.error(e);
        }
    }

    async function loadAppointments() {
        const tbody = document.getElementById('appointmentsTableBody');
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">Loading...</td></tr>';

        try {
            const res = await fetch(`${API_URL}/appointments`, { 
                headers: { 'Authorization': `Bearer ${token}` } 
            });
            const appts = await res.json();
            
            tbody.innerHTML = '';
            
            if(appts.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center">No appointments found.</td></tr>';
                return;
            }

            appts.forEach(a => {
                const tr = document.createElement('tr');
                const statusClass = getStatusClass(a.status);
                tr.innerHTML = `
                    <td style="font-weight:600;">${a.date}</td>
                    <td>${a.time}</td>
                    <td>${a.patientName}</td>
                    <td>${a.reason || '—'}</td>
                    <td>
                        <select class="status-select" data-id="${a.id}" style="padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border-color); font-size: 0.85rem; font-weight: 600; cursor: pointer; background: white;">
                            <option value="Pending" ${a.status === 'Pending' ? 'selected' : ''}>⏳ Pending</option>
                            <option value="Confirmed" ${a.status === 'Confirmed' ? 'selected' : ''}>✅ Confirmed</option>
                            <option value="Completed" ${a.status === 'Completed' ? 'selected' : ''}>✔️ Completed</option>
                            <option value="Cancelled" ${a.status === 'Cancelled' ? 'selected' : ''}>❌ Cancelled</option>
                        </select>
                    </td>
                `;
                tbody.appendChild(tr);
            });

            // Attach status change listeners
            document.querySelectorAll('.status-select').forEach(select => {
                select.addEventListener('change', async (e) => {
                    const appointmentId = e.target.getAttribute('data-id');
                    const newStatus = e.target.value;
                    await updateAppointmentStatus(appointmentId, newStatus);
                });
            });
        } catch(e) { showToast('Error loading appointments', 'error'); }
    }

    function getStatusClass(status) {
        if (status === 'Confirmed') return 'status-confirmed';
        if (status === 'Completed') return 'status-completed';
        if (status === 'Cancelled') return 'status-cancelled';
        return 'status-pending';
    }

    async function updateAppointmentStatus(appointmentId, newStatus) {
        try {
            const res = await fetch(`${API_URL}/appointments/${appointmentId}/status`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: newStatus })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to update status');

            showToast(`Appointment marked as ${newStatus}`, 'success');
        } catch(e) {
            showToast(e.message, 'error');
            loadAppointments(); // Reload to reset dropdown to actual status
        }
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
                        <p class="text-secondary mb-1" style="font-size: 0.9rem;">Patient: <strong>${r.patientName}</strong></p>
                        <p class="mb-1">${r.description}</p>
                        <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 10px 0;">
                        <div class="d-flex justify-content-between align-items-center">
                            <small>${r.date}</small>
                            <div class="d-flex gap-1" style="align-items: center;">
                                ${r.file_url ? `<a href="${API_URL.replace('/api', '')}/${r.file_url}" target="_blank" class="text-secondary" title="View PDF"><i class="fa-solid fa-file-pdf"></i></a>` : ''}
                                <a href="#" onclick="openModal('Medical Record', '<p><strong>Type:</strong> ${r.type}</p><p><strong>Patient:</strong> ${r.patientName}</p><p><strong>Description:</strong> ${r.description}</p>')" class="text-teal" style="font-weight:600; text-decoration:none;">View <i class="fa-solid fa-external-link-alt"></i></a>
                            </div>
                        </div>
                    </div>
                `;
            });
        } catch(e) { showToast('Error loading records', 'error'); }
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
                    showToast('Record uploaded successfully', 'success');
                    uploadForm.reset();
                    document.getElementById('uploadModal').classList.remove('active');
                    loadRecords();
                } else {
                    showToast(result.error || 'Upload failed', 'error');
                }
            } catch (err) {
                console.error(err);
                showToast('Upload failed', 'error');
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

    // Toast functionality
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
});
