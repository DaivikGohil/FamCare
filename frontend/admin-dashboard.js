const API_URL = '/api';
let currentUser = null;
let currentToken = null;

document.addEventListener('DOMContentLoaded', () => {
    // Auth Check
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    if (!token || !userStr) {
        window.location.href = 'login.html';
        return;
    }

    currentUser = JSON.parse(userStr);
    currentToken = token;

    if (currentUser.role !== 'admin') {
        alert('Access denied. Admin only.');
        window.location.href = 'index.html';
        return;
    }

    // Set Welcome Name
    document.getElementById('welcomeName').textContent = currentUser.name || 'Admin';

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    });

    // SPA Navigation
    const navLinks = document.querySelectorAll('.sidebar-nav a[data-section]');
    const sections = document.querySelectorAll('.spa-section');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navLinks.forEach(l => l.classList.remove('active'));
            sections.forEach(s => s.style.display = 'none');

            link.classList.add('active');
            const target = link.getAttribute('data-section');
            document.getElementById(target).style.display = 'block';
            
            // Update Title
            document.getElementById('pageTitle').textContent = link.innerText.trim();

            // Reload data for the section
            if (target === 'dashboard') loadDashboardStats();
            if (target === 'emergencies') loadEmergencies();
            if (target === 'doctors') loadDoctors();
            if (target === 'patients') loadPatients();
            if (target === 'appointments') loadAppointments();
        });
    });

async function loadEmergencies() {
    const tbody = document.getElementById('emergenciesTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">Loading...</td></tr>';

    try {
        const res = await fetch(`${API_URL}/admin/emergencies`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        const data = await res.json();
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No emergency requests.</td></tr>';
            return;
        }

        data.forEach(e => {
            const statusClass = `status-${e.status.toLowerCase()}`;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${e.id}</td>
                <td>${e.user_name} (ID: ${e.user_id})</td>
                <td>${new Date(e.created_at).toLocaleString()}</td>
                <td><span class="status-badge ${statusClass}">${e.status}</span></td>
                <td>
                    <select class="status-select" onchange="updateEmergencyStatus(${e.id}, this.value)">
                        <option value="Pending" ${e.status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="Acknowledged" ${e.status === 'Acknowledged' ? 'selected' : ''}>Acknowledged</option>
                        <option value="Resolved" ${e.status === 'Resolved' ? 'selected' : ''}>Resolved</option>
                    </select>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color:var(--error);">Error loading emergencies.</td></tr>';
    }
}

window.updateEmergencyStatus = async function(id, status) {
    try {
        const res = await fetch(`${API_URL}/admin/emergencies/${id}`, {
            method: 'PATCH',
            headers: { 
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        });
        if (res.ok) {
            showToast('Emergency status updated', 'success');
            loadEmergencies();
        }
    } catch (err) {
        showToast('Failed to update status', 'error');
    }
};

    // Modals
    const addDoctorModal = document.getElementById('addDoctorModal');
    const addDoctorBtn = document.getElementById('addDoctorBtn');
    const closeAddDoctorModal = document.getElementById('closeAddDoctorModal');

    addDoctorBtn.addEventListener('click', () => {
        addDoctorModal.classList.add('active');
    });

    closeAddDoctorModal.addEventListener('click', () => {
        addDoctorModal.classList.remove('active');
    });
    
    document.getElementById('addDoctorForm').addEventListener('submit', handleAddDoctor);

    // Initial Load
    loadDashboardStats();
});

// --- Helper to make authenticated API calls ---
const authHeaders = () => ({
    'Authorization': `Bearer ${currentToken}`,
    'Content-Type': 'application/json'
});

// --- Data Loaders ---

async function loadDashboardStats() {
    try {
        const res = await fetch(`${API_URL}/admin/stats`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        if (!res.ok) throw new Error('Failed to load stats');
        const stats = await res.json();

        document.getElementById('statDoctors').textContent = stats.doctors;
        document.getElementById('statPatients').textContent = stats.patients;
        document.getElementById('statAppointments').textContent = stats.appointments;
    } catch(e) {
        console.error('Error loading dashboard stats', e);
        document.getElementById('statDoctors').textContent = '—';
        document.getElementById('statPatients').textContent = '—';
        document.getElementById('statAppointments').textContent = '—';
    }
}

async function loadDoctors() {
    const tbody = document.getElementById('doctorsTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">Loading...</td></tr>';

    try {
        const res = await fetch(`${API_URL}/doctors`);
        if (!res.ok) throw new Error('Failed to load doctors');
        const docs = await res.json();
        
        tbody.innerHTML = '';

        if (docs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No doctors found.</td></tr>';
            return;
        }
        
        docs.forEach(doc => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${doc.id}</td>
                <td style="font-weight: 600;">${doc.name}</td>
                <td>${doc.specialty || 'N/A'}</td>
                <td>${doc.experience || 'N/A'}</td>
                <td class="action-flex">
                    <button class="btn btn-secondary btn-sm text-error delete-doc-btn" data-id="${doc.id}">
                        <i class="fa-solid fa-trash"></i> Remove
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Attach delete listeners
        document.querySelectorAll('.delete-doc-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("Are you sure you want to remove this doctor?")) {
                    const id = e.currentTarget.getAttribute('data-id');
                    try {
                        const res = await fetch(`${API_URL}/users/${id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${currentToken}` }
                        });
                        if (!res.ok) {
                            const data = await res.json();
                            throw new Error(data.error || 'Delete failed');
                        }
                        showToast('Doctor removed successfully', 'success');
                        loadDoctors();
                        loadDashboardStats();
                    } catch(err) {
                        showToast(err.message, 'error');
                    }
                }
            });
        });
    } catch(e) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color:var(--error);">Error loading doctors.</td></tr>';
        console.error(e);
    }
}

async function loadPatients() {
    const tbody = document.getElementById('patientsTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">Loading...</td></tr>';

    try {
        const res = await fetch(`${API_URL}/patients`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        if (!res.ok) throw new Error('Failed to load patients');
        const pats = await res.json();
        
        tbody.innerHTML = '';

        if (pats.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No patients found.</td></tr>';
            return;
        }
        
        pats.forEach(pat => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${pat.id}</td>
                <td>${pat.name}</td>
                <td>${pat.email}</td>
                <td>${pat.created_at ? pat.created_at.split('T')[0] : 'Recent'}</td>
                <td class="action-flex">
                    <button class="btn btn-secondary btn-sm text-error delete-pat-btn" data-id="${pat.id}">
                        <i class="fa-solid fa-trash"></i> Remove
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Attach delete listeners
        document.querySelectorAll('.delete-pat-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("Are you sure you want to remove this patient?")) {
                    const id = e.currentTarget.getAttribute('data-id');
                    try {
                        const res = await fetch(`${API_URL}/users/${id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${currentToken}` }
                        });
                        if (!res.ok) {
                            const data = await res.json();
                            throw new Error(data.error || 'Delete failed');
                        }
                        showToast('Patient removed successfully', 'success');
                        loadPatients();
                        loadDashboardStats();
                    } catch(err) {
                        showToast(err.message, 'error');
                    }
                }
            });
        });
    } catch(e) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color:var(--error);">Error loading patients.</td></tr>';
        console.error(e);
    }
}

async function loadAppointments() {
    const tbody = document.getElementById('appointmentsTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">Loading...</td></tr>';

    try {
        const res = await fetch(`${API_URL}/appointments`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        if (!res.ok) throw new Error('Failed to load appointments');
        const appts = await res.json();
        
        tbody.innerHTML = '';

        if (appts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No appointments found.</td></tr>';
            return;
        }
        
        appts.forEach(apt => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${apt.date}</td>
                <td>${apt.time}</td>
                <td>${apt.doctorName || 'N/A'}</td>
                <td>${apt.patientName || 'N/A'}</td>
                <td class="action-flex">
                    <button class="btn btn-secondary btn-sm text-error delete-apt-btn" data-id="${apt.id}">
                        Cancel
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Attach delete listeners
        document.querySelectorAll('.delete-apt-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("Cancel this appointment?")) {
                    const id = e.currentTarget.getAttribute('data-id');
                    try {
                        const res = await fetch(`${API_URL}/appointments/${id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${currentToken}` }
                        });
                        if (!res.ok) {
                            const data = await res.json();
                            throw new Error(data.error || 'Delete failed');
                        }
                        showToast('Appointment cancelled successfully', 'success');
                        loadAppointments();
                        loadDashboardStats();
                    } catch(err) {
                        showToast(err.message, 'error');
                    }
                }
            });
        });
    } catch(e) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color:var(--error);">Error loading appointments.</td></tr>';
        console.error(e);
    }
}

async function handleAddDoctor(e) {
    e.preventDefault();
    const name = document.getElementById('newDocName').value;
    const email = document.getElementById('newDocEmail').value;
    const password = document.getElementById('newDocPassword').value;
    const spec = document.getElementById('newDocSpec').value;
    const exp = document.getElementById('newDocExp').value;

    try {
        const res = await fetch(`${API_URL}/admin/add-doctor`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ name, email, password, specialty: spec, experience: exp })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to add doctor');

        showToast('Doctor added successfully!', 'success');
        document.getElementById('addDoctorModal').classList.remove('active');
        document.getElementById('addDoctorForm').reset();
        
        loadDoctors();
        loadDashboardStats();
    } catch(err) {
        showToast(err.message, 'error');
    }
}

// Global Toast logic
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
