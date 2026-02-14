/**
 * LuxeParts Authentication Controller
 * Manages secure login and registration for the workshop management system.
 * Handles JWT storage and form validation.
 */

document.addEventListener("DOMContentLoaded", () => {
  // --- LOGIN HANDLER ---
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;
      const submitBtn = loginForm.querySelector('button[type="submit"]');

      // Visual feedback: Disable button during request
      setLoadingState(submitBtn, true);

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        const data = await response.json();

        if (response.ok) {
          // Store JSON Web Token for authenticated requests
          localStorage.setItem("token", data.token);
          window.location.href = "dashboard.html";
        } else {
          showError(data.message || "Authentication failed.");
        }
      } catch (error) {
        console.error("Login Error:", error);
        showError("Unable to connect to LuxeParts server.");
      } finally {
        setLoadingState(submitBtn, false);
      }
    });
  }

  // --- SIGN UP HANDLER ---
  const signupForm = document.getElementById("signupForm");
  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const name = document.getElementById("name").value;
      const phone = document.getElementById("phone").value;
      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;
      const confirmPassword = document.getElementById("confirmPassword").value;
      const submitBtn = signupForm.querySelector('button[type="submit"]');

      // Client-side validation
      if (password !== confirmPassword) {
        return showError("Passwords do not match.");
      }

      setLoadingState(submitBtn, true);

      try {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, phone, email, password }),
        });

        const data = await response.json();

        if (response.ok) {
          alert("Registration successful! Welcome to the LuxeParts team.");
          window.location.href = "login.html";
        } else {
          showError(data.message || data.error || "Registration failed.");
        }
      } catch (error) {
        console.error("Signup Error:", error);
        showError("Service currently unavailable.");
      } finally {
        setLoadingState(submitBtn, false);
      }
    });
  }
});

/**
 * Utility: UI Loading State
 * Improves UX by preventing multiple clicks and showing activity.
 */
function setLoadingState(button, isLoading) {
  if (isLoading) {
    button.disabled = true;
    button.dataset.originalText = button.innerText;
    button.innerText = "Processing...";
    button.style.opacity = "0.7";
  } else {
    button.disabled = false;
    button.innerText = button.dataset.originalText;
    button.style.opacity = "1";
  }
}

/**
 * Utility: Error Display
 * Can be upgraded later to a custom modal or toast notification.
 */
function showError(message) {
  // Currently using alert, but styled to be professional
  alert(`LuxeParts System Message: \n\n${message}`);
}
