const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

const initDb = () => {
    db.serialize(() => {
        // Users Table (Role: 'patient' or 'doctor')
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL,
            specialty TEXT,
            license TEXT,
            experience TEXT,
            rating REAL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Appointments Table
        db.run(`CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER,
            doctor_id INTEGER,
            date TEXT NOT NULL,
            time TEXT NOT NULL,
            reason TEXT,
            status TEXT DEFAULT 'Pending'
        )`);

        // Records Table
        db.run(`CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER,
            doctor_id INTEGER,
            type TEXT NOT NULL,
            description TEXT,
            date TEXT,
            file_url TEXT
        )`);

        // Emergency Requests Table
        db.run(`CREATE TABLE IF NOT EXISTS emergency_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            user_name TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            status TEXT DEFAULT 'Pending'
        )`);

        // Seed Data
        db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
            if (row && row.count === 0) {
                console.log("Seeding initial database...");
                const salt = bcrypt.genSaltSync(10);
                const pass = bcrypt.hashSync("password123", salt);

                // Doctors
                const docs = [
                    ['Dr. Sarah Jenkins', 'sarah@famcare.com', pass, 'doctor', 'Cardiologist', 'MD12345', '12 Years', 4.8],
                    ['Dr. Michael Chen', 'michael@famcare.com', pass, 'doctor', 'Pediatrician', 'MD67890', '8 Years', 4.9],
                    ['Dr. Emily Parker', 'emily@famcare.com', pass, 'doctor', 'General Practice', 'MD11223', '5 Years', 4.7]
                ];
                
                const stmtDocs = db.prepare(`INSERT INTO users (name, email, password, role, specialty, license, experience, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
                docs.forEach(doc => stmtDocs.run(doc));
                stmtDocs.finalize();

                // Patients
                const patients = [
                    ['John Doe', 'john@example.com', pass, 'patient'],
                    ['Alice Smith', 'alice@example.com', pass, 'patient']
                ];

                const stmtPts = db.prepare(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`);
                patients.forEach(pt => stmtPts.run(pt));
                stmtPts.finalize();

                // Admin
                db.run(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`, 
                    ['Admin User', 'admin@famcare.com', pass, 'admin']);

                // Sample record and appointment (Note: Relying on sequential auto-increment, patients should be IDs 4 and 5)
                setTimeout(() => {
                    db.run(`INSERT INTO appointments (patient_id, doctor_id, date, time, reason, status) VALUES (4, 1, '2026-04-15', '10:00 AM', 'Routine Checkup', 'Confirmed')`);
                    db.run(`INSERT INTO appointments (patient_id, doctor_id, date, time, reason, status) VALUES (5, 2, '2026-04-16', '14:30 PM', 'Child vaccination', 'Pending')`);
                    
                    db.run(`INSERT INTO records (patient_id, doctor_id, type, description, date) VALUES (4, 1, 'Lab Result', 'Blood test analysis: Normal levels', '2026-04-10')`);
                    db.run(`INSERT INTO records (patient_id, doctor_id, type, description, date) VALUES (4, 1, 'Prescription', 'Aspirin 500mg, twice a day', '2026-04-11')`);
                }, 500); 
            }
        });
    });
};

initDb();

module.exports = db;
