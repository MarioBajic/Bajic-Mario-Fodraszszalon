// =====================================================
// AUTHORIZATION
// =====================================================

async function checkAdmin() {
    try {
        const res = await fetch("php/check_admin.php", {
            credentials: "include"
        });

        const data = await res.json();

        if (!data.isAdmin) {
            window.location.href = "login.html";
            return false;
        }

        return true;

    } catch (error) {
        window.location.href = "login.html";
        return false;
    }
}

async function logout() {
    await fetch("php/logout.php", {
        credentials: "include"
    });

    window.location.href = "index.html";
}

// =====================================================
// GLOBÁLIS ÁLLAPOTOK
// =====================================================

let bookings = [];
let services = [];
let stylists = [];
let scheduleView = "today";
let specialDays = [];


// =====================================================
// HTML ELEMEK
// =====================================================

const table = document.getElementById("bookingTable");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const dateFilter = document.getElementById("dateFilter");

const totalCount = document.getElementById("totalCount");
const todayCount = document.getElementById("todayCount");
const cancelledCount = document.getElementById("cancelledCount");
const todayInfo = document.getElementById("todayInfo");

const workScheduleList = document.getElementById("workScheduleList");
const scheduleStylistFilter = document.getElementById("scheduleStylistFilter");
const scheduleRangeText = document.getElementById("scheduleRangeText");

const newStylist = document.getElementById("newStylist");
const newService = document.getElementById("newService");
const newDate = document.getElementById("newDate");
const newTime = document.getElementById("newTime");
const servicesTable = document.getElementById("servicesTable");

// =====================================================
// SEGÉDFÜGGVÉNYEK
// =====================================================

function statusBadge(status) {
    if (status === "confirmed") {
        return '<span class="badge success">Visszaigazolt</span>';
    }

    if (status === "pending") {
        return '<span class="badge warning">Függőben</span>';
    }

    if (status === "archived") {
        return '<span class="badge">Archiválva</span>';
    }

    return '<span class="badge danger">Lemondva</span>';
}

function formatDateTime(date, time) {
    return `${date} ${(time || "").slice(0, 5)}`;
}

function toLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function addDays(date, days) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
}

function getNextWeekDates() {
    const today = new Date();
    const day = today.getDay();
    const daysUntilMonday = ((8 - day) % 7) || 7;
    const monday = addDays(today, daysUntilMonday);

    return Array.from({ length: 7 }, (_, index) => {
        return toLocalDateKey(addDays(monday, index));
    });
}

function getHourNumber(time) {
    return Number((time || "00:00").slice(0, 2));
}

function formatDateLabel(dateKey) {
    return new Date(`${dateKey}T12:00:00`).toLocaleDateString("hu-HU", {
        month: "long",
        day: "numeric",
        weekday: "long"
    });
}

// =====================================================
// SZOLGÁLTATÁSOK KEZELÉSE
// =====================================================

async function loadServicesTable() {
    try {
        const res = await fetch("php/services.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            servicesTable.innerHTML = `<tr><td colspan="4">Nem sikerült betölteni.</td></tr>`;
            return;
        }

        services = data.services;

        servicesTable.innerHTML = services.map(service => `
            <tr>
                <td><strong>${service.name}</strong></td>
                <td>${Number(service.price).toLocaleString("hu-HU")} Ft</td>
                <td>${service.duration_minutes} perc</td>
                <td>
                    <button class="action-btn accept" onclick="editService(${service.id})">Szerkesztés</button>
                    <button class="action-btn cancel" onclick="deleteService(${service.id})">Törlés</button>
                </td>
            </tr>
        `).join("");

    } catch (error) {
        servicesTable.innerHTML = `<tr><td colspan="4">Szerver hiba.</td></tr>`;
        console.error(error);
    }
}

function openServiceModal() {
    document.getElementById("serviceModalTitle").textContent = "Új szolgáltatás";
    document.getElementById("serviceForm").reset();
    document.getElementById("serviceId").value = "";
    document.getElementById("serviceModalBg").style.display = "flex";
}

function closeServiceModal() {
    document.getElementById("serviceModalBg").style.display = "none";
}

function editService(id) {
    const service = services.find(item => Number(item.id) === Number(id));

    if (!service) return;

    document.getElementById("serviceModalTitle").textContent = "Szolgáltatás szerkesztése";
    document.getElementById("serviceId").value = service.id;
    document.getElementById("serviceName").value = service.name;
    document.getElementById("servicePrice").value = service.price;
    document.getElementById("serviceDuration").value = service.duration_minutes;

    document.getElementById("serviceModalBg").style.display = "flex";
}

document.getElementById("serviceForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const id = document.getElementById("serviceId").value;

    const payload = {
        id: id ? Number(id) : null,
        name: document.getElementById("serviceName").value.trim(),
        price: Number(document.getElementById("servicePrice").value),
        duration_minutes: Number(document.getElementById("serviceDuration").value)
    };

    const url = id ? "php/services.php?action=update" : "php/services.php?action=add";

    try {
        const res = await fetch(url, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (data.status === "success") {
            closeServiceModal();
            loadServicesTable();
        } else {
            alert(data.message || "Mentési hiba.");
        }

    } catch (error) {
        alert("Szerver hiba.");
        console.error(error);
    }
});

async function deleteService(id) {
    if (!confirm("Biztosan törlöd ezt a szolgáltatást?")) return;

    try {
        const res = await fetch("php/services.php?action=delete", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
        });

        const data = await res.json();

        if (data.status === "success") {
            loadServicesTable();
        } else {
            alert(data.message || "Törlési hiba.");
        }

    } catch (error) {
        alert("Szerver hiba.");
        console.error(error);
    }
}

// =====================================================
// FOGLALÁSOK BETÖLTÉSE
// =====================================================

async function loadBookings() {
    try {
        const res = await fetch("php/bookings.php?action=list", {
            credentials: "include"
        });
        const data = await res.json();

        if (data.status !== "success") {
            table.innerHTML = `
                <tr>
                    <td colspan="6">Nem sikerült betölteni a foglalásokat.</td>
                </tr>
            `;
            console.error(data.message);
            return;
        }

        bookings = data.bookings;
        renderBookings();
        updateStats();
        loadTodayActivity();
        renderWorkSchedule();

    } catch (error) {
        console.log("Szerver hiba a foglalások betöltésekor:", error);

        table.innerHTML = `
            <tr>
                <td colspan="6">Szerver hiba történt.</td>
            </tr>
        `;
    }
}

function renderBookings() {
    const search = searchInput.value.toLowerCase();
    const filter = statusFilter.value;
    const selectedFilterDate = dateFilter.value;

    table.innerHTML = "";

    const filteredBookings = bookings
        .filter(item => filter === "all" ? item.status !== "archived" : item.status === filter)
        .filter(item => !selectedFilterDate || item.booking_date === selectedFilterDate)
        .filter(item =>
            item.guest_name.toLowerCase().includes(search) ||
            item.stylist_name.toLowerCase().includes(search) ||
            item.service_name.toLowerCase().includes(search)
        );

    if (filteredBookings.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="6">Nincs találat.</td>
            </tr>
        `;
        return;
    }

    filteredBookings.forEach(item => {
        table.innerHTML += `
            <tr>
                <td>
                    <strong>${item.guest_name}</strong>
                    <small>${item.phone || item.email || "Nincs elérhetőség"}</small>
                </td>
                <td>${item.stylist_name}</td>
                <td>${item.service_name}</td>
                <td>${formatDateTime(item.booking_date, item.booking_time)}</td>
                <td>${statusBadge(item.status)}</td>
                <td>
                    <button class="action-btn cancel" onclick="updateBookingStatus(${item.id}, 'cancelled')">Lemondás</button>
                    <button class="action-btn cancel" onclick="deleteBooking(${item.id})">Törlés</button>
                </td>
            </tr>
        `;
    });
}

function updateStats() {
    const today = toLocalDateKey(new Date());

    const activeBookings = bookings.filter(item => item.status !== "archived");
    const todayBookings = activeBookings.filter(item => item.booking_date === today);
    const cancelled = bookings.filter(item => item.status === "cancelled");

    todayCount.textContent = todayBookings.length;
    totalCount.textContent = activeBookings.length;
    cancelledCount.textContent = cancelled.length;

    todayInfo.textContent = `${todayBookings.length} foglalás ma`;
}

async function updateBookingStatus(id, status) {
    try {
        const res = await fetch("php/bookings.php?action=update", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ id, status })
        });

        const data = await res.json();

        if (data.status === "success") {
            loadBookings();
        } else {
            alert(data.message || "Nem sikerült módosítani a státuszt.");
        }

    } catch (error) {
        alert("Szerver hiba történt.");
        console.error(error);
    }
}

async function deleteBooking(id) {
    const sure = confirm("Biztosan törlöd ezt a foglalást?");

    if (!sure) return;

    try {
        const res = await fetch("php/bookings.php?action=delete", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ id })
        });

        const data = await res.json();

        if (data.status === "success") {
            loadBookings();
        } else {
            alert(data.message || "Nem sikerült törölni.");
        }

    } catch (error) {
        alert("Szerver hiba történt.");
        console.error(error);
    }
}

// =====================================================
// FODRÁSZOK KEZELÉSE
// =====================================================

async function loadAdminStylists() {
    const list = document.getElementById("adminStylistsList");

    try {
        const res = await fetch("php/stylists.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            list.innerHTML = "<p>Nem sikerült betölteni a fodrászokat.</p>";
            return;
        }

        stylists = data.stylists;

        list.innerHTML = stylists.map(stylist => `
            <div class="stylist-item admin-stylist-item">
                <img class="avatar" src="${stylist.image_url || "img/Stylist/default.jpg"}" alt="${stylist.name}">

                <div class="stylist-info">
                    <strong>${stylist.name}</strong>
                    <small>
                        ${stylist.specialty} • 
                        ${stylist.work_start.slice(0, 5)} - ${stylist.work_end.slice(0, 5)}
                    </small>
                </div>

                <div class="stylist-actions">
                    <button class="action-btn accept" onclick="editStylist(${stylist.id})">Szerk.</button>
                </div>
            </div>
        `).join("");

        syncScheduleStylistFilter();
        renderWorkSchedule();

    } catch (error) {
        list.innerHTML = "<p>Szerver hiba.</p>";
        console.error(error);
    }
}

async function openStylistModal() {
    document.getElementById("stylistModalTitle").textContent = "Új fodrász";
    document.getElementById("stylistForm").reset();
    document.getElementById("stylistId").value = "";

    document.getElementById("stylistImage").value = "";
    const preview = document.getElementById("stylistImagePreview");
    if (preview) preview.src = "";

    await loadServiceCheckboxes([]);

    document.getElementById("stylistModalBg").style.display = "flex";
}

function closeStylistModal() {
    document.getElementById("stylistModalBg").style.display = "none";
}

async function editStylist(id) {
    const stylist = stylists.find(item => Number(item.id) === Number(id));

    if (!stylist) return;

    document.getElementById("stylistModalTitle").textContent = "Fodrász szerkesztése";
    document.getElementById("stylistId").value = stylist.id;
    document.getElementById("stylistName").value = stylist.name;
    document.getElementById("stylistSpecialty").value = stylist.specialty;
    document.getElementById("stylistIntro").value = stylist.intro;
    document.getElementById("stylistImage").value = stylist.image_url || "";
    document.getElementById("stylistWorkStart").value = stylist.work_start.slice(0, 5);
    document.getElementById("stylistWorkEnd").value = stylist.work_end.slice(0, 5);

    const preview = document.getElementById("stylistImagePreview");
    if (preview) preview.src = stylist.image_url || "";

    let selectedServiceIds = [];

    try {
        const res = await fetch(`php/stylists.php?action=services&stylist_id=${id}`, {
            credentials: "include"
        });

        const data = await res.json();

        selectedServiceIds = data.status === "success"
            ? data.service_ids.map(Number)
            : [];

    } catch (error) {
        console.error("Fodrász szolgáltatásainak betöltési hibája:", error);
    }

    await loadServiceCheckboxes(selectedServiceIds);

    document.getElementById("stylistModalBg").style.display = "flex";
}

async function loadServiceCheckboxes(selectedServiceIds = []) {
    const box = document.getElementById("stylistServicesCheckboxes");

    try {
        const res = await fetch("php/services.php?action=list");
        const data = await res.json();

        if (data.status !== "success") {
            box.innerHTML = "<p>Nem sikerült betölteni a szolgáltatásokat.</p>";
            return;
        }

        box.innerHTML = data.services.map(service => {
            const checked = selectedServiceIds.includes(Number(service.id)) ? "checked" : "";

            return `
                <label class="checkbox-item">
                    <input type="checkbox" value="${service.id}" ${checked}>
                    <span>${service.name}</span>
                </label>
            `;
        }).join("");

    } catch (error) {
        box.innerHTML = "<p>Szerver hiba.</p>";
        console.error(error);
    }
}

document.getElementById("stylistForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const id = document.getElementById("stylistId").value;

    const selectedServices = Array.from(
        document.querySelectorAll("#stylistServicesCheckboxes input:checked")
    ).map(input => Number(input.value));

    const payload = {
        id: id ? Number(id) : null,
        name: document.getElementById("stylistName").value.trim(),
        specialty: document.getElementById("stylistSpecialty").value.trim(),
        intro: document.getElementById("stylistIntro").value.trim(),
        image_url: document.getElementById("stylistImage").value.trim(),
        work_start: document.getElementById("stylistWorkStart").value,
        work_end: document.getElementById("stylistWorkEnd").value,
        service_ids: selectedServices
    };

    const url = id ? "php/stylists.php?action=update" : "php/stylists.php?action=add";

    try {
        const res = await fetch(url, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (data.status === "success") {
            closeStylistModal();
            loadAdminStylists();
            loadStylistsToSelect();
        } else {
            alert(data.message || "Mentési hiba.");
        }

    } catch (error) {
        alert("Szerver hiba.");
        console.error(error);
    }
});

// =====================================================
// KÉPFELTÖLTÉS FODRÁSZHOZ
// =====================================================

const stylistImageFile = document.getElementById("stylistImageFile");

if (stylistImageFile) {
    stylistImageFile.addEventListener("change", async function () {
        const file = this.files[0];

        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);

        try {
            const res = await fetch("php/upload_stylist_image.php", {
                method: "POST",
                body: formData
            });

            const data = await res.json();

            if (data.status === "success") {
                document.getElementById("stylistImage").value = data.path;

                const preview = document.getElementById("stylistImagePreview");
                if (preview) preview.src = data.path;
            } else {
                alert(data.message || "Képfeltöltési hiba.");
            }

        } catch (error) {
            alert("Szerver hiba képfeltöltés közben.");
            console.error(error);
        }
    });
}

// =====================================================
// MAI AKTIVITÁS
// =====================================================

function loadTodayActivity() {
    const list = document.getElementById("todayActivityList");
    const today = toLocalDateKey(new Date());

    const todayBookings = bookings.filter(item =>
        item.booking_date === today &&
        item.status !== "archived" &&
        item.status !== "cancelled"
    );

    if (todayBookings.length === 0) {
        list.innerHTML = `<p>Ma még nincs aktív foglalás.</p>`;
        return;
    }

    list.innerHTML = todayBookings.map(item => `
        <div class="timeline-item">
            <strong>${(item.booking_time || "").slice(0, 5)}</strong>
            ${item.guest_name} - ${item.service_name}, fodrász: ${item.stylist_name}
        </div>
    `).join("");
}

// =====================================================
// MUNKAIDŐ BEOSZTÁS
// =====================================================

function syncScheduleStylistFilter() {
    if (!scheduleStylistFilter) return;

    const selectedValue = scheduleStylistFilter.value || "all";
    scheduleStylistFilter.innerHTML = `<option value="all">Összes fodrász</option>`;

    stylists.forEach(stylist => {
        scheduleStylistFilter.innerHTML += `
            <option value="${stylist.id}">
                ${stylist.name}
            </option>
        `;
    });

    scheduleStylistFilter.value = stylists.some(stylist => String(stylist.id) === selectedValue)
        ? selectedValue
        : "all";
}

function getCurrentWeekDates() {
    const today = new Date();
    const day = today.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const monday = addDays(today, diffToMonday);

    return Array.from({ length: 7 }, (_, index) => {
        return toLocalDateKey(addDays(monday, index));
    });
}

function getVisibleScheduleDates() {
    if (scheduleView === "currentWeek") {
        return getCurrentWeekDates();
    }

    if (scheduleView === "nextWeek") {
        return getNextWeekDates();
    }

    return [toLocalDateKey(new Date())];
}

function renderWorkSchedule() {
    if (!workScheduleList || stylists.length === 0) {
        if (workScheduleList) {
            workScheduleList.innerHTML = `<p>Nincs betölthető fodrász.</p>`;
        }
        return;
    }

    const selectedStylistId = scheduleStylistFilter?.value || "all";

    const visibleStylists = selectedStylistId === "all"
        ? stylists
        : stylists.filter(stylist => String(stylist.id) === selectedStylistId);

    const dates = getVisibleScheduleDates();

    if (scheduleRangeText) {
        scheduleRangeText.textContent = scheduleView === "today"
            ? `${formatDateLabel(dates[0])} foglalásai.`
            : `${formatDateLabel(dates[0])} - ${formatDateLabel(dates[dates.length - 1])} beosztása.`;
    }

    const activeBookings = bookings.filter(item =>
        item.status !== "cancelled" &&
        item.status !== "archived"
    );



    workScheduleList.innerHTML = visibleStylists.map(stylist => {
        const stylistBookings = activeBookings.filter(item =>
            Number(item.stylist_id) === Number(stylist.id) &&
            dates.includes(item.booking_date)
        );

        return `
            <div class="schedule-accordion">
                <button class="schedule-summary" type="button" onclick="toggleSchedule(${stylist.id})">
                    <div>
                        <strong>${stylist.name}</strong>
                        <small>${stylist.specialty} • ${stylistBookings.length} foglalás</small>
                    </div>
                    <span>${(stylist.work_start || "").slice(0, 5)} - ${(stylist.work_end || "").slice(0, 5)} ▾</span>
                </button>

                <div class="schedule-details" id="scheduleDetails-${stylist.id}">
                    ${renderStylistScheduleDetails(stylist, dates, activeBookings)}
                </div>
            </div>
        `;
    }).join("");
}

function renderStylistScheduleDetails(stylist, dates, activeBookings) {
    const startHour = getHourNumber(stylist.work_start);
    const endHour = getHourNumber(stylist.work_end);

    return dates.map(dateKey => {
        const dayBookings = activeBookings
            .filter(item =>
                item.booking_date === dateKey &&
                Number(item.stylist_id) === Number(stylist.id)
            )
            .sort((a, b) => (a.booking_time || "").localeCompare(b.booking_time || ""));

        const hoursHtml = Array.from(
            { length: Math.max(endHour - startHour, 0) },
            (_, index) => {
                const hour = startHour + index;

                const hourBookings = dayBookings.filter(item =>
                    getHourNumber(item.booking_time) === hour
                );

                return `
                    <div class="schedule-hour">
                        <div class="schedule-time">${String(hour).padStart(2, "0")}:00</div>
                        <div class="schedule-slot">
                            ${hourBookings.length
                        ? hourBookings.map(item => `
                                        <div class="schedule-booking">
                                            <strong>${(item.booking_time || "").slice(0, 5)} - ${item.guest_name}</strong>
                                            <small>${item.service_name} • ${item.duration_minutes} perc</small>
                                        </div>
                                    `).join("")
                        : `<span class="schedule-empty">Szabad</span>`
                    }
                        </div>
                    </div>
                `;
            }
        ).join("");

        return `
            <div class="schedule-day">
                <div class="schedule-day-header">
                    <div>
                        <strong>${formatDateLabel(dateKey)}</strong>
                        <span>${dayBookings.length} foglalás</span>
                    </div>
                </div>

                <div class="schedule-hours">
                    ${hoursHtml}
                </div>
            </div>
        `;
    }).join("");
}

function toggleSchedule(stylistId) {
    const box = document.getElementById(`scheduleDetails-${stylistId}`);

    if (!box) return;

    box.classList.toggle("open");
}

// =====================================================
// ÚJ FOGLALÁS ADMINBÓL
// =====================================================

async function loadStylistsToSelect() {
    try {
        const res = await fetch("php/stylists.php?action=list");
        const data = await res.json();

        if (data.status !== "success") return;

        newStylist.innerHTML = `<option value="">Fodrász kiválasztása</option>`;

        data.stylists.forEach(stylist => {
            newStylist.innerHTML += `
                <option value="${stylist.id}">
                    ${stylist.name}
                </option>
            `;
        });

    } catch (error) {
        console.log("Fodrászok betöltési hiba:", error);
    }
}

async function loadServicesByStylistToSelect(stylistId) {
    try {
        const res = await fetch(`php/services.php?action=by_stylist&stylist_id=${stylistId}`);
        const data = await res.json();

        if (data.status !== "success" || data.services.length === 0) {
            newService.innerHTML = `<option value="">Ehhez a fodrászhoz nincs szolgáltatás</option>`;
            return;
        }

        newService.innerHTML = `<option value="">Szolgáltatás kiválasztása</option>`;

        data.services.forEach(service => {
            newService.innerHTML += `
                <option value="${service.id}">
                    ${service.name} - ${Number(service.price).toLocaleString("hu-HU")} Ft / ${service.duration_minutes} perc
                </option>
            `;
        });

    } catch (error) {
        newService.innerHTML = `<option value="">Szerver hiba</option>`;
        console.error(error);
    }
}

newStylist.addEventListener("change", function () {
    const stylistId = this.value;

    newService.innerHTML = `<option value="">Szolgáltatás betöltése...</option>`;
    newTime.value = "";

    const slotsBox = document.getElementById("adminAvailableSlots");
    if (slotsBox) {
        slotsBox.innerHTML = `<p>Válassz szolgáltatást és dátumot.</p>`;
    }

    if (!stylistId) {
        newService.innerHTML = `<option value="">Először válassz fodrászt</option>`;
        return;
    }

    loadServicesByStylistToSelect(stylistId);
});

newService.addEventListener("change", loadAdminAvailableSlots);
newDate.addEventListener("change", loadAdminAvailableSlots);

async function loadAdminAvailableSlots() {
    const stylistId = newStylist.value;
    const serviceId = newService.value;
    const date = newDate.value;
    const slotsBox = document.getElementById("adminAvailableSlots");

    if (!slotsBox) return;

    newTime.value = "";

    if (!stylistId || !serviceId || !date) {
        slotsBox.innerHTML = `<p>Válassz fodrászt, szolgáltatást és dátumot.</p>`;
        return;
    }

    slotsBox.innerHTML = `<p>Időpontok betöltése...</p>`;

    try {
        const res = await fetch(
            `php/bookings.php?action=available_slots&stylist_id=${stylistId}&service_id=${serviceId}&date=${date}`
        );

        const data = await res.json();

        if (data.status !== "success" || data.slots.length === 0) {
            slotsBox.innerHTML = `<p>Nincs szabad időpont.</p>`;
            return;
        }

        slotsBox.innerHTML = data.slots.map(slot => `
            <button type="button" class="slot" onclick="selectAdminSlot('${slot}', this)">
                ${slot}
            </button>
        `).join("");

    } catch (error) {
        slotsBox.innerHTML = `<p>Szerver hiba.</p>`;
        console.error(error);
    }
}

function selectAdminSlot(time, button) {
    newTime.value = time;

    document.querySelectorAll("#adminAvailableSlots .slot").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");
}

function openModal() {
    document.getElementById("newBookingForm").reset();
    loadStylistsToSelect();
    newService.innerHTML = `<option value="">Először válassz fodrászt</option>`;
    newTime.value = "";

    const slotsBox = document.getElementById("adminAvailableSlots");
    if (slotsBox) {
        slotsBox.innerHTML = `<p>Válassz fodrászt, szolgáltatást és dátumot.</p>`;
    }

    document.getElementById("modalBg").style.display = "flex";
}

function closeModal() {
    document.getElementById("modalBg").style.display = "none";
}

document.getElementById("newBookingForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const guestName = document.getElementById("guestName").value.trim();
    const guestEmail = document.getElementById("guestEmail").value.trim();
    const guestPhone = document.getElementById("guestPhone").value.trim();
    const stylistId = document.getElementById("newStylist").value;
    const serviceId = document.getElementById("newService").value;
    const date = document.getElementById("newDate").value;
    const time = document.getElementById("newTime").value;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^(\+36|06)?[\s-]?(20|30|31|50|70)[\s-]?\d{3}[\s-]?\d{4}$/;

    if (!guestEmail && !guestPhone) {
        alert("Kérlek adj meg email címet vagy telefonszámot!");
        return;
    }

    if (guestEmail && !emailRegex.test(guestEmail)) {
        alert("Kérlek érvényes email címet adj meg!");
        return;
    }

    if (guestPhone && !phoneRegex.test(guestPhone)) {
        alert("Kérlek érvényes magyar telefonszámot adj meg!");
        return;
    }

    if (!guestName || !stylistId || !serviceId || !date || !time) {
        alert("Kérlek tölts ki minden mezőt és válassz szabad időpontot!");
        return;
    }

    try {
        const res = await fetch("php/bookings.php?action=create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                guest_name: guestName,
                guest_email: guestEmail,
                guest_phone: guestPhone,
                stylist_id: Number(stylistId),
                service_id: Number(serviceId),
                booking_date: date,
                booking_time: time
            })
        });

        const data = await res.json();

        if (data.status === "success") {
            this.reset();
            closeModal();
            loadBookings();
        } else {
            alert(data.message || "Nem sikerült menteni a foglalást.");
        }

    } catch (error) {
        alert("Szerver hiba történt a mentés közben.");
        console.error(error);
    }
});

// =====================================================
// NYITVATARTÁS KEZELÉSE
// =====================================================

const openingHoursAdminList = document.getElementById("openingHoursAdminList");
const specialDaysTable = document.getElementById("specialDaysTable");

async function loadOpeningHoursAdmin() {
    const res = await fetch("php/opening_hours.php?action=list");
    const data = await res.json();

    if (data.status !== "success") {
        openingHoursAdminList.innerHTML = "<p>Nem sikerült betölteni.</p>";
        return;
    }

    openingHoursAdminList.innerHTML = data.opening_hours.map(day => `
        <div class="opening-row">
            <strong>${day.day_name}</strong>

            <input type="time" id="open-${day.day_of_week}" value="${day.open_time ? day.open_time.slice(0, 5) : ""}">
            <input type="time" id="close-${day.day_of_week}" value="${day.close_time ? day.close_time.slice(0, 5) : ""}">

            <label>
                <input 
                    type="checkbox" 
                    id="closed-${day.day_of_week}" 
                    ${Number(day.is_closed) === 1 ? "checked" : ""}
                    onchange="toggleOpeningInputs(${day.day_of_week})"
                >
                Zárva
            </label>

            <button class="action-btn accept" onclick="saveOpeningDay(${day.day_of_week})">
                Mentés
            </button>
        </div>
    `).join("");

    data.opening_hours.forEach(day => {
        toggleOpeningInputs(day.day_of_week);
    });
}

function toggleOpeningInputs(dayOfWeek) {
    const closed = document.getElementById(`closed-${dayOfWeek}`).checked;

    document.getElementById(`open-${dayOfWeek}`).disabled = closed;
    document.getElementById(`close-${dayOfWeek}`).disabled = closed;
}

async function saveOpeningDay(dayOfWeek) {
    const isClosed = document.getElementById(`closed-${dayOfWeek}`).checked;

    const payload = {
        day_of_week: dayOfWeek,
        open_time: document.getElementById(`open-${dayOfWeek}`).value,
        close_time: document.getElementById(`close-${dayOfWeek}`).value,
        is_closed: isClosed ? 1 : 0
    };

    const res = await fetch("php/update_opening_hours.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data.status === "success") {
        alert("Nyitvatartás mentve.");
        loadOpeningHoursAdmin();
    } else {
        alert(data.message || "Mentési hiba.");
    }
}

async function loadSpecialDays() {
    try {
        const res = await fetch("php/opening_hours.php?action=special_days");
        const data = await res.json();

        if (data.status !== "success") {
            specialDaysTable.innerHTML = `<tr><td colspan="5">Nem sikerült betölteni.</td></tr>`;
            return;
        }

        specialDays = data.special_days;

        if (specialDays.length === 0) {
            specialDaysTable.innerHTML = `<tr><td colspan="5">Nincs kivételes nap.</td></tr>`;
            return;
        }

        specialDaysTable.innerHTML = specialDays.map(day => `
            <tr>
                <td>${day.special_date}</td>
                <td>${Number(day.is_closed) === 1 ? "Zárva" : day.open_time.slice(0, 5)}</td>
                <td>${Number(day.is_closed) === 1 ? "Zárva" : day.close_time.slice(0, 5)}</td>
                <td>${day.note || "-"}</td>
                <td>
                    <button class="action-btn accept" onclick="editSpecialDay(${day.id})">Szerkesztés</button>
                    <button class="action-btn cancel" onclick="deleteSpecialDay(${day.id})">Törlés</button>
                </td>
            </tr>
        `).join("");

    } catch (error) {
        specialDaysTable.innerHTML = `<tr><td colspan="5">Szerver hiba.</td></tr>`;
        console.error("Kivételes napok betöltési hiba:", error);
    }
}

function editSpecialDay(id) {
    const day = specialDays.find(item => Number(item.id) === Number(id));

    if (!day) return;

    document.getElementById("specialDayModalTitle").textContent = "Kivételes nap szerkesztése";
    document.getElementById("specialDayId").value = day.id;
    document.getElementById("specialDate").value = day.special_date;
    document.getElementById("specialClosed").checked = Number(day.is_closed) === 1;
    document.getElementById("specialOpenTime").value = day.open_time ? day.open_time.slice(0, 5) : "";
    document.getElementById("specialCloseTime").value = day.close_time ? day.close_time.slice(0, 5) : "";
    document.getElementById("specialNote").value = day.note || "";

    document.getElementById("specialDayModalBg").style.display = "flex";
}

function openSpecialDayModal() {
    document.getElementById("specialDayModalTitle").textContent = "Új kivételes nap";
    document.getElementById("specialDayForm").reset();
    document.getElementById("specialDayId").value = "";
    document.getElementById("specialDayModalBg").style.display = "flex";
}

function closeSpecialDayModal() {
    document.getElementById("specialDayModalBg").style.display = "none";
}

document.getElementById("specialDayForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const id = document.getElementById("specialDayId").value;
    const isClosed = document.getElementById("specialClosed").checked;

    const payload = {
        id: id ? Number(id) : null,
        special_date: document.getElementById("specialDate").value,
        open_time: document.getElementById("specialOpenTime").value,
        close_time: document.getElementById("specialCloseTime").value,
        is_closed: isClosed ? 1 : 0,
        note: document.getElementById("specialNote").value.trim()
    };

    const url = id ? "php/update_special_day.php" : "php/add_special_day.php";

    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data.status === "success") {
        closeSpecialDayModal();
        loadSpecialDays();
    } else {
        alert(data.message || "Mentési hiba.");
    }
});

async function deleteSpecialDay(id) {
    if (!confirm("Biztosan törlöd ezt a kivételes napot?")) return;

    const res = await fetch("php/delete_special_day.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
    });

    const data = await res.json();

    if (data.status === "success") {
        loadSpecialDays();
    } else {
        alert(data.message || "Törlési hiba.");
    }
}

function initCollapsiblePanels() {
    document.querySelectorAll(".admin-panel-toggle").forEach(header => {
        header.addEventListener("click", function () {
            const parent = this.parentElement;
            parent.classList.toggle("collapsed");
        });
    });
}

//Flatpicker
function initDatePickers() {
    flatpickr("#newDate", {
        locale: "hu",
        dateFormat: "Y-m-d",
        minDate: "today"
    });

    flatpickr("#dateFilter", {
        locale: "hu",
        dateFormat: "Y-m-d"
    });

    flatpickr("#specialDate", {
        locale: "hu",
        dateFormat: "Y-m-d"
    });
}

// =====================================================
// ESEMÉNYEK
// =====================================================

searchInput.addEventListener("input", renderBookings);
statusFilter.addEventListener("change", renderBookings);
dateFilter.addEventListener("change", renderBookings);
scheduleStylistFilter?.addEventListener("change", renderWorkSchedule);

document.querySelectorAll("[data-schedule-view]").forEach(button => {
    button.addEventListener("click", () => {
        scheduleView = button.dataset.scheduleView;

        document.querySelectorAll("[data-schedule-view]").forEach(item => {
            item.classList.toggle("active", item === button);
        });

        renderWorkSchedule();
    });
});

document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") return;

    document.querySelectorAll(".modal-bg").forEach(modal => {
        modal.style.display = "none";
    });
});

document.querySelectorAll(".modal-bg").forEach(modalBg => {
    modalBg.addEventListener("click", function (e) {
        if (e.target === modalBg) {
            modalBg.style.display = "none";
        }
    });
});

// =====================================================
// INDÍTÁS
// =====================================================

initAdmin();
async function initAdmin() {
    const isLoggedIn = await checkAdmin();

    if (!isLoggedIn) return;

    loadBookings();
    loadStylistsToSelect();
    loadAdminStylists();
    loadServicesTable();
    loadOpeningHoursAdmin();
    loadSpecialDays();


    newService.innerHTML = `<option value="">Először válassz fodrászt</option>`;

    initCollapsiblePanels();
    initDatePickers();
}