// =====================================================
// HAMBURGER MENÜ
// =====================================================

const hamburgerBtn = document.getElementById("hamburgerBtn");
const navLinks = document.getElementById("navLinks");

hamburgerBtn.addEventListener("click", () => {
    hamburgerBtn.classList.toggle("active");
    navLinks.classList.toggle("active");
});

navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
        hamburgerBtn.classList.remove("active");
        navLinks.classList.remove("active");
    });
});

// =====================================================
// 1. FADE-IN ANIMÁCIÓ
// =====================================================

const fadeElements = document.querySelectorAll(".fade");
const fadeObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add("show");
        }
    });
});

fadeElements.forEach(element => fadeObserver.observe(element));

// =====================================================
// 2. FONTOS HTML ELEMEK
// =====================================================

const stylistContainer = document.getElementById("stylistContainer");
const bookingStepContainer = document.getElementById("bookingStepContainer");
const pricingContainer = document.getElementById("pricingContainer");

// =====================================================
// 3. FOGLALÁSI ÁLLAPOTOK
// =====================================================

let selectedStylist = null;
let selectedService = null;
let selectedDate = null;
let selectedTime = null;

// =====================================================
// 4. FODRÁSZOK BETÖLTÉSE ADATBÁZISBÓL
// API: php/stylists.php?action=list
// =====================================================

async function loadStylists() {
    try {
        const res = await fetch("php/stylists.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            stylistContainer.innerHTML = "<p>Nem sikerült betölteni a fodrászokat.</p>";
            return;
        }

        stylistContainer.innerHTML = data.stylists.map(stylist => `
            <div class="card" onclick="selectStylist(${stylist.id})">
                <img src="${stylist.image_url}" alt="${stylist.name}">
                <div class="card-content">
                    <span class="tag">${stylist.specialty}</span>
                    <h3>${stylist.name}</h3>
                    <p>${stylist.intro}</p>
                    <small>
                        Munkaidő: ${stylist.work_start.slice(0, 5)} - ${stylist.work_end.slice(0, 5)}
                    </small>
                </div>
            </div>
        `).join("");

        bookingStepContainer.innerHTML = `
            <p>Válassz egy fodrászt a fenti listából az időpontfoglaláshoz.</p>
        `;

    } catch (error) {
        stylistContainer.innerHTML = "<p>Szerver hiba történt a fodrászok betöltésekor.</p>";
        console.error(error);
    }
}

// =====================================================
// 5. SZOLGÁLTATÁSOK ÉS ÁRLISTA BETÖLTÉSE A FŐOLDALRA
// API: php/services.php?action=list
// =====================================================

async function loadPublicServices() {
    try {
        const res = await fetch("php/services.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            pricingContainer.innerHTML = "<p>Nem sikerült betölteni az árlistát.</p>";
            return;
        }

        // Árlista szekció
        pricingContainer.innerHTML = data.services.map(service => `
            <div class="price">
                <h3>${service.name}</h3>
                <span>${Number(service.price).toLocaleString("hu-HU")} Ft</span>
                <p>${service.duration_minutes} perc</p>
            </div>
        `).join("");

    } catch (error) {
        pricingContainer.innerHTML = "<p>Szerver hiba történt.</p>";
        console.error(error);
    }
}

// =====================================================
// 6. FODRÁSZ KIVÁLASZTÁSA
// API: php/stylists.php?action=get&id=...
// =====================================================

async function selectStylist(stylistId) {
    try {
        const res = await fetch(`php/stylists.php?action=get&id=${stylistId}`);
        const data = await res.json();

        if (data.status !== "success") {
            alert(data.message);
            return;
        }

        selectedStylist = data.stylist;
        selectedService = null;
        selectedDate = null;
        selectedTime = null;

        renderBookingForm();

        await loadServicesIntoBookingForm();

        setupBookingFormEvents();

        document.getElementById("booking").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        alert("Hiba történt a fodrász betöltésekor.");
        console.error(error);
    }
}

// =====================================================
// 7. FOGLALÁSI FORM KIRAJZOLÁSA
// =====================================================

function renderBookingForm() {
    bookingStepContainer.innerHTML = `
        <div class="booking-card">
            <button type="button" class="back-btn" onclick="resetBooking()">
                ← Vissza a fodrászokhoz
            </button>

            <h3>${selectedStylist.name} időpontjai</h3>
            <p>${selectedStylist.intro}</p>

            <p>
                <strong>Munkaidő:</strong>
                ${selectedStylist.work_start.slice(0, 5)} - ${selectedStylist.work_end.slice(0, 5)}
            </p>

            <form id="bookingForm">
                <input type="text" id="guestName" placeholder="Neved" required>
                <input type="email" id="guestEmail" placeholder="Email címed">
                <input type="tel" id="guestPhone" placeholder="Telefonszámod" required>

                <label>Szolgáltatás kiválasztása</label>
                <select id="serviceSelect" required>
                    <option value="">Szolgáltatás kiválasztása</option>
                </select>

                <label>Dátum kiválasztása</label>
                <input type="date" id="bookingDate" required>

                <h4>Szabad időpontok</h4>
                <div id="availableSlots" class="slots">
                    <p>Először válassz szolgáltatást és dátumot.</p>
                </div>

                <div id="bookingMessage"></div>

                <button type="submit" id="bookingSubmitBtn" disabled>
                    Lefoglalom
                </button>
            </form>
        </div>
    `;

    flatpickr("#bookingDate", {
        locale: "hu",
        dateFormat: "Y-m-d",
        minDate: "today"
    });
}

// =====================================================
// 8. SZOLGÁLTATÁSOK BETÖLTÉSE A FOGLALÁSI FORMBA
// API: php/services.php?action=by_stylist
// =====================================================

async function loadServicesIntoBookingForm() {
    const serviceSelect = document.getElementById("serviceSelect");

    try {
        const res = await fetch(
            `php/services.php?action=by_stylist&stylist_id=${selectedStylist.id}`
        );

        const data = await res.json();

        if (data.status !== "success") {
            serviceSelect.innerHTML = `<option value="">Nem sikerült betölteni</option>`;
            return;
        }

        serviceSelect.innerHTML = `<option value="">Szolgáltatás kiválasztása</option>`;

        if (data.services.length === 0) {
            serviceSelect.innerHTML = `<option value="">Ehhez a fodrászhoz nincs szolgáltatás</option>`;
            return;
        }

        data.services.forEach(service => {
            serviceSelect.innerHTML += `
                <option value="${service.id}">
                    ${service.name} - ${Number(service.price).toLocaleString("hu-HU")} Ft / ${service.duration_minutes} perc
                </option>
            `;
        });

    } catch (error) {
        serviceSelect.innerHTML = `<option value="">Szerver hiba</option>`;
        console.error(error);
    }
}

// =====================================================
// 9. FOGLALÁSI FORM ESEMÉNYEK
// - szolgáltatásválasztás
// - dátumválasztás
// - submit
// =====================================================

function setupBookingFormEvents() {
    const serviceSelect = document.getElementById("serviceSelect");
    const dateInput = document.getElementById("bookingDate");
    const bookingForm = document.getElementById("bookingForm");

    const today = new Date().toISOString().split("T")[0];
    dateInput.setAttribute("min", today);

    serviceSelect.addEventListener("change", function () {
        selectedService = this.value;
        selectedTime = null;
        disableSubmitButton();

        if (selectedService && selectedDate) {
            loadAvailableSlots();
        }
    });

    dateInput.addEventListener("change", function () {
        selectedDate = this.value;
        selectedTime = null;
        disableSubmitButton();

        if (selectedService && selectedDate) {
            loadAvailableSlots();
        }
    });

    bookingForm.addEventListener("submit", saveBooking);
}

// =====================================================
// 10. SZABAD IDŐPONTOK BETÖLTÉSE
// API: php/bookings.php?action=available_slots
// =====================================================

async function loadAvailableSlots() {
    const slotsDiv = document.getElementById("availableSlots");

    slotsDiv.innerHTML = `
        <div class="loading-slots">
            Időpontok betöltése...
        </div>
    `;

    if (!selectedStylist || !selectedService || !selectedDate) {
        slotsDiv.innerHTML = "<p>Válassz szolgáltatást és dátumot.</p>";
        return;
    }

    try {
        const res = await fetch(
            `php/bookings.php?action=available_slots&stylist_id=${selectedStylist.id}&service_id=${selectedService}&date=${selectedDate}`
        );

        const data = await res.json();

        if (data.status !== "success") {
            slotsDiv.innerHTML = `<p>${data.message}</p>`;
            return;
        }

        if (data.slots.length === 0) {
            slotsDiv.innerHTML = "<p>Erre a napra nincs szabad időpont.</p>";
            return;
        }

        slotsDiv.innerHTML = data.slots.map(slot => `
            <button type="button" class="slot" onclick="selectTime('${slot}', this)">
                ${slot}
            </button>
        `).join("");

    } catch (error) {
        slotsDiv.innerHTML = "<p>Nem sikerült betölteni az időpontokat.</p>";
        console.error(error);
    }
}

// =====================================================
// 11. IDŐPONT KIVÁLASZTÁSA
// =====================================================

function selectTime(time, button) {
    selectedTime = time;

    document.querySelectorAll(".slot").forEach(slot => {
        slot.classList.remove("active");
    });

    button.classList.add("active");

    enableSubmitButton();
}

// =====================================================
// 12. FOGLALÁS MENTÉSE
// API: php/bookings.php?action=create
// =====================================================

async function saveBooking(e) {
    e.preventDefault();

    const guestName = document.getElementById("guestName").value.trim();
    const guestEmail = document.getElementById("guestEmail").value.trim();
    const guestPhone = document.getElementById("guestPhone").value.trim();

    if (!validateBookingForm(guestName, guestEmail, guestPhone)) {
        return;
    }

    const submitBtn = document.getElementById("bookingSubmitBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Mentés folyamatban...";

    try {
        const res = await fetch("php/bookings.php?action=create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                stylist_id: Number(selectedStylist.id),
                service_id: Number(selectedService),
                guest_name: guestName,
                guest_email: guestEmail,
                guest_phone: guestPhone,
                booking_date: selectedDate,
                booking_time: selectedTime
            })
        });

        const data = await res.json();

        if (data.status === "success") {
            showSuccess();
        } else {
            showBookingMessage(data.message || "Nem sikerült menteni a foglalást.");
            submitBtn.disabled = false;
            submitBtn.textContent = "Lefoglalom";
        }

    } catch (error) {
        showBookingMessage("Szerver hiba történt a foglalás mentésekor.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Lefoglalom";
        console.error(error);
    }
}

// =====================================================
// 13. FOGLALÁSI FORM VALIDÁCIÓ
// - név kötelező
// - email vagy telefon közül legalább az egyik kötelező
// - email formátum
// - magyar telefonszám formátum
// =====================================================

function validateBookingForm(guestName, guestEmail, guestPhone) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^(\+36|06)?[\s-]?(20|30|31|50|70)[\s-]?\d{3}[\s-]?\d{4}$/;

    if (!guestName) {
        showBookingMessage("Kérlek add meg a neved!");
        return false;
    }

    if (!guestPhone) {
        showBookingMessage("Telefonszám megadása kötelező!");
        return false;
    }

    if (guestEmail && !emailRegex.test(guestEmail)) {
        showBookingMessage("Kérlek érvényes email címet adj meg!");
        return false;
    }

    if (guestPhone && !phoneRegex.test(guestPhone)) {
        showBookingMessage("Kérlek érvényes magyar telefonszámot adj meg!");
        return false;
    }

    if (!selectedStylist || !selectedService || !selectedDate || !selectedTime) {
        showBookingMessage("Kérlek válassz szolgáltatást, dátumot és időpontot!");
        return false;
    }

    return true;
}

// =====================================================
// 14. ÜZENETEK MEGJELENÍTÉSE
// =====================================================

function showBookingMessage(text, type = "error") {
    const box = document.getElementById("bookingMessage");

    if (!box) return;

    box.textContent = text;
    box.className = type === "success"
        ? "booking-msg success"
        : "booking-msg error";
}

// =====================================================
// 15. SIKERES FOGLALÁS KÉPERNYŐ
// =====================================================

function showSuccess() {
    bookingStepContainer.innerHTML = `
        <div class="success-card">
            <h3>Sikeres foglalás!</h3>
            <p>Az időpontodat rögzítettük.</p>

            <p>
                <strong>Fodrász:</strong> ${selectedStylist.name}<br>
                <strong>Dátum:</strong> ${selectedDate}<br>
                <strong>Időpont:</strong> ${selectedTime}
            </p>

            <button type="button" onclick="resetBooking()">
                Vissza a fodrászokhoz
            </button>
        </div>
    `;
}

// =====================================================
// 16. FOGLALÁS RESET
// =====================================================

function resetBooking() {
    selectedStylist = null;
    selectedService = null;
    selectedDate = null;
    selectedTime = null;

    bookingStepContainer.innerHTML = `
        <p>Válassz egy fodrászt a fenti listából az időpontfoglaláshoz.</p>
    `;

    document.getElementById("stylists").scrollIntoView({
        behavior: "smooth"
    });
}

// =====================================================
// 17. GOMB ÁLLAPOTOK
// =====================================================

function enableSubmitButton() {
    const button = document.getElementById("bookingSubmitBtn");

    if (button) {
        button.disabled = false;
    }
}

function disableSubmitButton() {
    const button = document.getElementById("bookingSubmitBtn");

    if (button) {
        button.disabled = true;
    }
}
// =====================================================
// NYITVARTARTÁS BETÖLTÉSE
// =====================================================

async function loadOpeningHours() {
    const container = document.getElementById("openingHoursContainer");

    if (!container) return;
    try {
        const res = await fetch("php/opening_hours.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            container.innerHTML = "<p>Nyitvatartás betöltése sikertelen.</p>";
            return;
        }

        container.innerHTML = data.opening_hours.map(day => {
            if (Number(day.is_closed) === 1) {
                return `<p>${day.day_name}: Zárva</p>`;
            }

            return `
                <p>
                    ${day.day_name}: 
                    ${day.open_time.slice(0, 5)} - ${day.close_time.slice(0, 5)}
                </p>
            `;
        }).join("");

    } catch (error) {
        container.innerHTML = "<p>Szerver hiba.</p>";
    }
}
// =====================================================
// SCROLL TO TOP GOMB
// =====================================================

const scrollBtn = document.getElementById("scrollTopBtn");
window.addEventListener("scroll", () => {
    if (window.scrollY > 400) {
        scrollBtn.classList.add("show");
    } else {
        scrollBtn.classList.remove("show");
    }
});

scrollBtn.addEventListener("click", () => {
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});

loadPublicServices();
loadOpeningHours();