const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("loginBtn");
const loginMessage = document.getElementById("loginMessage");
const togglePassword = document.getElementById("togglePassword");

togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";
    togglePassword.textContent = isPassword ? "Rejt" : "Mutat";
});

function showMessage(text, type = "error") {
    loginMessage.textContent = text;
    loginMessage.className = type === "success"
        ? "login-msg success"
        : "login-msg error";
}

loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();

    if (!email || !password) {
        showMessage("Kérlek tölts ki minden mezőt!");
        return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = "Belépés folyamatban...";

    try {
        const res = await fetch("php/login.php", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await res.json();

        if (data.status === "success") {
            showMessage("Sikeres belépés, átirányítás...", "success");

            setTimeout(() => {
                window.location.href = "admin.html";
            }, 700);
        } else {
            showMessage(data.message || "Hibás belépési adatok.");
            loginBtn.disabled = false;
            loginBtn.textContent = "Belépés";
        }

    } catch (error) {
        showMessage("Szerver hiba történt.");
        loginBtn.disabled = false;
        loginBtn.textContent = "Belépés";
        console.error(error);
    }
});