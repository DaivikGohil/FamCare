const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'famcare_secret_key_123';

// Setup multer for PDF uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dateFolder = new Date().toISOString().slice(0, 7); // e.g., "2026-04"
        const dir = path.join(__dirname, '../reports', dateFolder);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
        cb(null, Date.now() + '_' + safeName);
    }
});
const upload = multer({ storage: storage, fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDFs are allowed'));
}});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/reports', express.static(path.join(__dirname, '../reports')));
app.use('/photos', express.static(path.join(__dirname, '../photos')));
app.use('/Famcare Site Images', express.static(path.join(__dirname, '../Famcare Site Images')));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../frontend')));

// --- Authentication Routes ---

app.post('/api/auth/register', (req, res) => {
    const { name, email, password, role, specialty, license } = req.body;
    
    // Hash password
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    const query = `INSERT INTO users (name, email, password, role, specialty, license) VALUES (?, ?, ?, ?, ?, ?)`;
    db.run(query, [name, email, hashedPassword, role, specialty || null, license || null], function(err) {
        if (err) {
            return res.status(400).json({ error: 'User with this email already exists' });
        }
        res.status(201).json({ message: 'User registered successfully', userId: this.lastID });
    });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;

    db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, user) => {
        if (err || !user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const validPassword = bcrypt.compareSync(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, SECRET_KEY, { expiresIn: '2h' });
        res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
    });
});

// Middleware for auth protection
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) return res.status(401).json({ error: 'Invalid token' });
        req.user = decoded;
        next();
    });
};

// --- API Routes ---

// Get all doctors (Public route for homepage)
app.get('/api/doctors', (req, res) => {
    db.all(`SELECT id, name, specialty, experience, rating FROM users WHERE role = 'doctor'`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get patients (protected, doctor and admin)
app.get('/api/patients', authenticate, (req, res) => {
    if(req.user.role !== 'doctor' && req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    
    db.all(`SELECT id, name, email, created_at FROM users WHERE role = 'patient'`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get a specific patient's profile (appointments + records) for the doctor
app.get('/api/patients/:id/profile', authenticate, (req, res) => {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden' });
    }

    const patientId = req.params.id;
    const doctorId = req.user.id;

    // Get patient info
    db.get(`SELECT id, name, email, created_at FROM users WHERE id = ? AND role = 'patient'`, [patientId], (err, patient) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!patient) return res.status(404).json({ error: 'Patient not found' });

        // Get appointments between this patient and doctor
        db.all(`
            SELECT a.id, a.date, a.time, a.reason, a.status, d.name as doctorName
            FROM appointments a
            LEFT JOIN users d ON a.doctor_id = d.id
            WHERE a.patient_id = ?
            ORDER BY a.date DESC
        `, [patientId], (err, appointments) => {
            if (err) return res.status(500).json({ error: err.message });

            // Get medical records for this patient
            db.all(`
                SELECT r.id, r.type, r.description, r.date, r.file_url, d.name as doctorName
                FROM records r
                LEFT JOIN users d ON r.doctor_id = d.id
                WHERE r.patient_id = ?
                ORDER BY r.date DESC
            `, [patientId], (err, records) => {
                if (err) return res.status(500).json({ error: err.message });

                res.json({
                    ...patient,
                    appointments,
                    records
                });
            });
        });
    });
});

// Get appointments for a user
app.get('/api/appointments', authenticate, (req, res) => {
    const userId = req.user.id;
    const role = req.user.role;
    
    let query = `
        SELECT a.id, a.date, a.time, a.reason, a.status, 
               patient.name as patientName, doctor.name as doctorName 
        FROM appointments a
        LEFT JOIN users patient ON a.patient_id = patient.id
        LEFT JOIN users doctor ON a.doctor_id = doctor.id
    `;
    let params = [];

    if (role === 'patient') {
        query += ` WHERE a.patient_id = ?`;
        params.push(userId);
    } else if (role === 'doctor') {
        query += ` WHERE a.doctor_id = ?`;
        params.push(userId);
    }
    // admin gets all appointments (no WHERE clause)

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Book appointment
app.post('/api/appointments', authenticate, (req, res) => {
    const { doctor_id, date, time, reason } = req.body;
    let patient_id = req.user.id;

    const query = `INSERT INTO appointments (patient_id, doctor_id, date, time, reason) VALUES (?, ?, ?, ?, ?)`;
    db.run(query, [patient_id, doctor_id, date, time, reason], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Appointment booked successfully', appointmentId: this.lastID });
    });
});

// Update appointment status (doctor or admin)
app.patch('/api/appointments/:id/status', authenticate, (req, res) => {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden' });
    }

    const { status } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be: ' + validStatuses.join(', ') });
    }

    // Doctors can only update their own appointments
    if (req.user.role === 'doctor') {
        db.run(`UPDATE appointments SET status = ? WHERE id = ? AND doctor_id = ?`, 
            [status, req.params.id, req.user.id], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                if (this.changes === 0) return res.status(404).json({ error: 'Appointment not found or not yours' });
                res.json({ message: 'Status updated successfully' });
            });
    } else {
        db.run(`UPDATE appointments SET status = ? WHERE id = ?`, 
            [status, req.params.id], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                if (this.changes === 0) return res.status(404).json({ error: 'Appointment not found' });
                res.json({ message: 'Status updated successfully' });
            });
    }
});

// Delete appointment (admin only)
app.delete('/api/appointments/:id', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    
    db.run(`DELETE FROM appointments WHERE id = ?`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Appointment deleted successfully' });
    });
});

// Get medical records
app.get('/api/records', authenticate, (req, res) => {
    const userId = req.user.id;
    const role = req.user.role;
    
    let query = `
        SELECT r.id, r.type, r.description, r.date, r.file_url,
               p.name as patientName, d.name as doctorName
        FROM records r
        LEFT JOIN users p ON r.patient_id = p.id
        LEFT JOIN users d ON r.doctor_id = d.id
    `;
    let params = [];

    if (role === 'patient') {
        query += ` WHERE r.patient_id = ?`;
        params.push(userId);
    } else if (role === 'doctor') {
        query += ` WHERE r.doctor_id = ?`;
        params.push(userId);
    }

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Upload medical record (PDF)
app.post('/api/records/upload', authenticate, upload.single('pdf'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No PDF file uploaded' });

    const role = req.user.role;
    let patient_id = role === 'patient' ? req.user.id : req.body.patient_id;
    let doctor_id = role === 'doctor' ? req.user.id : null;
    const type = req.body.type || 'Uploaded Record';
    const description = req.body.description || '';
    const date = new Date().toISOString().split('T')[0];
    const dateFolder = date.slice(0, 7);
    const file_url = 'reports/' + dateFolder + '/' + req.file.filename;

    if (role === 'doctor' && !patient_id) {
        return res.status(400).json({ error: 'Patient ID is required for doctor uploads' });
    }

    const query = `INSERT INTO records (patient_id, doctor_id, type, description, date, file_url) VALUES (?, ?, ?, ?, ?, ?)`;
    db.run(query, [patient_id, doctor_id, type, description, date, file_url], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Record uploaded successfully', recordId: this.lastID, file_url });
    });
});

// --- Admin Routes ---

// Admin stats
app.get('/api/admin/stats', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    db.get(`SELECT 
        (SELECT COUNT(*) FROM users WHERE role = 'doctor') as doctors,
        (SELECT COUNT(*) FROM users WHERE role = 'patient') as patients,
        (SELECT COUNT(*) FROM appointments) as appointments
    `, [], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(row);
    });
});

// Admin add doctor
app.post('/api/admin/add-doctor', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    const { name, email, password, specialty, experience } = req.body;
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password || 'password123', salt);

    const query = `INSERT INTO users (name, email, password, role, specialty, experience) VALUES (?, ?, ?, 'doctor', ?, ?)`;
    db.run(query, [name, email, hashedPassword, specialty || null, experience || null], function(err) {
        if (err) return res.status(400).json({ error: 'Doctor with this email already exists' });
        res.status(201).json({ message: 'Doctor added successfully', doctorId: this.lastID });
    });
});

// Admin delete user (doctor or patient)
app.delete('/api/users/:id', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    
    db.run(`DELETE FROM users WHERE id = ? AND role != 'admin'`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'User not found or cannot delete admin' });
        res.json({ message: 'User deleted successfully' });
    });
});
// --- AI Chatbot Route (Rule-based) ---

app.post('/api/chatbot', authenticate, (req, res) => {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });

    const msg = message.toLowerCase().trim();
    let reply = '';

    // Keyword-based response rules
    if (msg.includes('fever') || msg.includes('temperature')) {
        reply = '🌡️ You may have a fever. Please stay hydrated, rest well, and consult a general physician if it persists beyond 2 days.';
    } else if (msg.includes('headache') || msg.includes('head pain') || msg.includes('migraine')) {
        reply = '🤕 This may be due to stress, dehydration, or lack of sleep. Try drinking water and resting. If it persists, please consult a doctor.';
    } else if (msg.includes('cold') || msg.includes('cough') || msg.includes('flu') || msg.includes('sneez')) {
        reply = '🤧 Sounds like common cold symptoms. Rest, stay warm, and drink plenty of fluids. If symptoms worsen, consult a doctor.';
    } else if (msg.includes('stomach') || msg.includes('nausea') || msg.includes('vomit') || msg.includes('diarrhea')) {
        reply = '🤢 Stomach issues can arise from food or infections. Stay hydrated with ORS and avoid heavy food. See a doctor if it lasts more than a day.';
    } else if (msg.includes('appointment') || msg.includes('book') || msg.includes('schedule')) {
        reply = '📅 You can book an appointment directly from your Dashboard or the homepage booking section. Choose your preferred doctor and time slot!';
    } else if (msg.includes('emergency') || msg.includes('urgent') || msg.includes('critical')) {
        reply = '🚨 Please use the Emergency button (red button) for immediate help. You can also call 108 for an ambulance.';
    } else if (msg.includes('record') || msg.includes('report') || msg.includes('medical history')) {
        reply = '📋 Your medical records are available in the "My Records" section of your dashboard. You can also upload new PDF records there.';
    } else if (msg.includes('doctor') || msg.includes('specialist')) {
        reply = '👨‍⚕️ We have verified specialists including Cardiologists, Pediatricians, and General Practitioners. Visit the homepage to see our team!';
    } else if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey') || msg.includes('good morning') || msg.includes('good evening')) {
        reply = '👋 Hello! I\'m FamCare\'s health assistant. How can I help you today? You can ask me about symptoms, appointments, or emergency services.';
    } else if (msg.includes('thank') || msg.includes('thanks')) {
        reply = '😊 You\'re welcome! Stay healthy and don\'t hesitate to reach out if you need anything else.';
    } else if (msg.includes('pain') || msg.includes('hurt') || msg.includes('ache')) {
        reply = '💊 I\'m sorry you\'re in pain. Can you tell me more about where it hurts? In the meantime, please consult a doctor for proper diagnosis.';
    } else if (msg.includes('covid') || msg.includes('corona') || msg.includes('pandemic')) {
        reply = '😷 If you suspect COVID-19, please isolate yourself, wear a mask, and get tested immediately. Contact your nearest health center.';
    } else if (msg.includes('medicine') || msg.includes('drug') || msg.includes('prescription')) {
        reply = '💊 For medication queries, please consult your doctor. You can find your prescriptions in the Medical Records section of your dashboard.';
    } else {
        reply = '🤔 Sorry, I couldn\'t understand your query. Please try asking about symptoms, appointments, records, or emergency services. For complex health issues, please consult a doctor.';
    }

    res.json({ reply, timestamp: new Date().toISOString() });
});

// --- Emergency Support Routes ---

app.post('/api/emergency', authenticate, (req, res) => {
    const userId = req.user.id;
    const userName = req.user.name;

    const query = `INSERT INTO emergency_requests (user_id, user_name, status) VALUES (?, ?, 'Pending')`;
    db.run(query, [userId, userName], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to log emergency request' });
        res.json({ 
            message: 'Emergency request logged successfully', 
            requestId: this.lastID,
            status: 'Pending',
            helpline: '108',
            hospital: 'City General Hospital — 2.3 km away'
        });
    });
});

// Admin: Get all emergency requests
app.get('/api/admin/emergencies', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    db.all(`SELECT e.id, e.user_id, e.user_name, e.created_at, e.status 
            FROM emergency_requests e 
            ORDER BY e.created_at DESC`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Admin: Update emergency request status
app.patch('/api/admin/emergencies/:id', authenticate, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    const { status } = req.body;
    const validStatuses = ['Pending', 'Acknowledged', 'Resolved'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be: ' + validStatuses.join(', ') });
    }

    db.run(`UPDATE emergency_requests SET status = ? WHERE id = ?`, [status, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Emergency request not found' });
        res.json({ message: 'Emergency status updated' });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
