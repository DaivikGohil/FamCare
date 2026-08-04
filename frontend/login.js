document.addEventListener('DOMContentLoaded', () => {
    const authForm = document.getElementById('authForm');
    const toggleAuthModeBtn = document.getElementById('toggleAuthMode');
    const toggleAuthModeText = document.getElementById('toggleAuthModeText');
    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const submitBtn = document.getElementById('submitBtn');
    
    const signupFields = document.getElementById('signupFields');
    const doctorFields = document.getElementById('doctorFields');
    
    const btnPatientRole = document.getElementById('btnPatientRole');
    const btnDoctorRole = document.getElementById('btnDoctorRole');
    const btnAdminRole = document.getElementById('btnAdminRole');

    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');

    let isLoginMode = true;
    let selectedRole = 'patient';

    // Password Toggle
    if (togglePassword) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            togglePassword.classList.toggle('fa-eye');
            togglePassword.classList.toggle('fa-eye-slash');
        });
    }

    // Role Selection Logic
    const setRole = (role) => {
        selectedRole = role;
        
        // Reset all buttons to secondary
        [btnPatientRole, btnDoctorRole, btnAdminRole].forEach(btn => {
            if(btn) btn.classList.replace('btn-primary', 'btn-secondary');
        });

        if (role === 'patient') {
            if(btnPatientRole) btnPatientRole.classList.replace('btn-secondary', 'btn-primary');
            if (!isLoginMode) doctorFields.style.display = 'none';
        } else if (role === 'doctor') {
            if(btnDoctorRole) btnDoctorRole.classList.replace('btn-secondary', 'btn-primary');
            if (!isLoginMode) doctorFields.style.display = 'block';
        } else if (role === 'admin') {
            if(btnAdminRole) btnAdminRole.classList.replace('btn-secondary', 'btn-primary');
            if (!isLoginMode) doctorFields.style.display = 'none';
        }
    };

    if(btnPatientRole) btnPatientRole.addEventListener('click', () => setRole('patient'));
    if(btnDoctorRole) btnDoctorRole.addEventListener('click', () => setRole('doctor'));
    if(btnAdminRole) btnAdminRole.addEventListener('click', () => setRole('admin'));

    // Auth Mode Toggle (Login vs Signup)
    function handleToggleAuthMode(e) {
        e.preventDefault();
        isLoginMode = !isLoginMode;
        
        if (isLoginMode) {
            authTitle.innerText = 'Welcome Back';
            authSubtitle.innerText = 'Please enter your details to sign in.';
            submitBtn.innerText = 'Sign In';
            toggleAuthModeText.innerHTML = `Don't have an account? <a href="#" id="toggleAuthMode" class="text-teal" style="font-weight: 600;">Sign Up</a>`;
            
            signupFields.style.display = 'none';
            doctorFields.style.display = 'none';
        } else {
            authTitle.innerText = 'Create Account';
            authSubtitle.innerText = 'Join FamCare today.';
            submitBtn.innerText = 'Create Account';
            toggleAuthModeText.innerHTML = `Already have an account? <a href="#" id="toggleAuthMode" class="text-teal" style="font-weight: 600;">Sign In</a>`;
            
            signupFields.style.display = 'block';
            if (selectedRole === 'doctor') doctorFields.style.display = 'block';
        }

        // re-bind event after replacing innerHTML
        document.getElementById('toggleAuthMode').addEventListener('click', handleToggleAuthMode);
    }

    toggleAuthModeBtn.addEventListener('click', handleToggleAuthMode);

    // Form Submission
    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        submitBtn.disabled = true;
        submitBtn.innerText = 'Processing...';

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        const payload = { email, password };
        let endpoint = `${API_URL}/auth/login`;

        if (!isLoginMode) {
            endpoint = `${API_URL}/auth/register`;
            payload.name = document.getElementById('name').value;
            payload.role = selectedRole;
            
            if (selectedRole === 'doctor') {
                payload.specialty = document.getElementById('specialty').value;
                payload.license = document.getElementById('license').value;
            }
        }

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.error || 'Authentication failed');

            if (isLoginMode) {
                // Store JWT and user
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                
                showToast('Login successful!', 'success');
                
                setTimeout(() => {
                    if (data.user.role === 'admin') {
                        window.location.href = 'admin-dashboard.html';
                    } else if (data.user.role === 'doctor') {
                        window.location.href = 'doctor-dashboard.html';
                    } else {
                        window.location.href = 'patient-dashboard.html';
                    }
                }, 1000);
            } else {
                showToast('Registration successful! Please login.', 'success');
                // Automatically switch back to login mode
                document.getElementById('toggleAuthMode').click();
                document.getElementById('email').value = email;
                document.getElementById('password').value = '';
            }

        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerText = isLoginMode ? 'Sign In' : 'Create Account';
        }
    });
});
