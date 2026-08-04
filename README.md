# FamCare

FamCare is a comprehensive healthcare management web application designed to streamline operations for clinics and hospitals. It provides tailored experiences through role-based access for Administrators, Doctors, and Patients, facilitating appointment scheduling, medical record management, and overall administrative oversight.

## 🚀 Features

- **Role-Based Authentication**: Secure login system directing users to their respective dashboards (Admin, Doctor, Patient).
- **Admin Dashboard**: Manage system operations, add or remove doctors, and oversee the platform.
- **Doctor Dashboard**: Manage daily schedules, view interactive appointment statuses, and access enriched patient profiles.
- **Patient Dashboard**: Request consultations and view personal medical history or upcoming appointments.
- **Responsive Registration & Login**: Easy and secure account creation and authentication.

## 🛠️ Technology Stack

**Frontend**
- HTML5
- CSS3 (Vanilla, custom UI/UX design)
- JavaScript (Vanilla ECMAScript)

**Backend**
- Node.js
- Express.js
- JSON Web Tokens (JWT) for secure authentication
- bcryptjs for password hashing
- Multer for file uploads
- CORS for cross-origin resource sharing

**Database**
- SQLite (Local, lightweight relational database)

## 📂 Project Structure

```
FamCare/
├── backend/            # Express server, SQLite database (database.sqlite), and API routes
│   ├── server.js       # Main backend entry point
│   ├── db.js           # Database connection and initialization
│   ├── package.json    # Backend dependencies
│   └── uploads/        # Uploaded files
├── frontend/           # Client-side files (HTML, CSS, JS)
│   ├── index.html      # Landing page
│   ├── login.html      # Authentication portal
│   ├── admin-dashboard.html
│   ├── doctor-dashboard.html
│   ├── patient-dashboard.html
│   ├── styles.css      # Core application styling
│   └── script.js       # Shared utility scripts
├── photos/             # Image assets used in the frontend UI
└── reports/            # Directory for storing downloaded/generated reports
```

## ⚙️ Installation & Setup

1. **Clone the repository** (if applicable) or download the project files.
2. **Setup the Backend**:
   - Open a terminal and navigate to the `backend` directory:
     ```bash
     cd FamCare/backend
     ```
   - Install the required Node.js dependencies:
     ```bash
     npm install
     ```
   - Start the backend server:
     ```bash
     node server.js
     ```
   - The API will be accessible at `http://localhost:3000` (or as configured in `server.js`).
3. **Run the Frontend**:
   - You can open the `frontend/index.html` file directly in your web browser.
   - For the best experience (to avoid CORS issues with local files depending on browser security settings), serve the `frontend` folder using a local web server (e.g., VS Code's "Live Server" extension).

## 🔒 Default Access (If using mock/seed data)
*Note: Refer to `db.js` for initial seed data to log in with, or register a new user on the platform.*
