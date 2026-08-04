const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./backend/database.sqlite');
db.all("SELECT * FROM users", (err, users) => {
    console.log("USERS:", JSON.stringify(users, null, 2));
    db.all("SELECT * FROM appointments", (err, appts) => {
        console.log("APPOINTMENTS:", JSON.stringify(appts, null, 2));
        db.close();
    });
});

