const USER_STORAGE_KEY = "workshopPortalUser";

function getLoggedInUser() {
  return localStorage.getItem(USER_STORAGE_KEY);
}

function setLoggedInUser(username) {
  localStorage.setItem(USER_STORAGE_KEY, username);
}

function clearLoggedInUser() {
  localStorage.removeItem(USER_STORAGE_KEY);
}

function ensureAuthenticatedOrAlert() {
  const user = getLoggedInUser();
  if (!user) {
    alert("You didn't login! Please sign up or log in first.");
    window.location.href = "/pages/login.html";
    return null;
  }
  return user;
}

// --- LOGIN / SIGNUP PAGE LOGIC ---
function initAuthPage() {
  const authForm = document.getElementById("authForm");
  const signupBtn = document.getElementById("signupBtn");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const statusMessage = document.getElementById("statusMessage");

  if (!authForm) return;

  signupBtn?.addEventListener("click", async () => {
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    try {
      const response = await fetch("/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(data.alertMessage || "uncssucsessful");
        if (statusMessage) {
          statusMessage.textContent = data.message || "uncssucsessful";
        }
        return;
      }

      setLoggedInUser(data.username);
      alert("Sign up successful! Redirecting to workshops dashboard...");
      window.location.href = "/pages/index.html";
    } catch (err) {
      alert("uncssucsessful");
      if (statusMessage) statusMessage.textContent = "Network error during sign up.";
    }
  });

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(data.alertMessage || "uncssucsessful");
        if (statusMessage) {
          statusMessage.textContent = data.message || "uncssucsessful";
        }
        return;
      }

      setLoggedInUser(data.username);
      window.location.href = data.redirectTo || "/pages/index.html";
    } catch (err) {
      alert("uncssucsessful");
      if (statusMessage) statusMessage.textContent = "Network error during login.";
    }
  });
}

// --- DASHBOARD (index.html) LOGIC ---
function renderWorkshops(workshops, container, currentUser) {
  container.innerHTML = "";

  if (!workshops || workshops.length === 0) {
    container.innerHTML = "<p class='placeholder-text'>No workshops found.</p>";
    return;
  }

  workshops.forEach((ws) => {
    const card = document.createElement("article");
    card.className = "workshop-card";
    card.dataset.workshopId = ws.id;

    const isFull = Number(ws.capacity) <= 0;
    const badgeClass = isFull ? "badge-full" : "badge-open";
    const badgeLabel = isFull ? "Full" : "Seats Available";

    card.innerHTML = `
      <div>
        <h3>${ws.workshop}</h3>
        <p class="workshop-meta"><strong>Workshop ID:</strong> ${ws.id}</p>
        <p class="workshop-meta"><strong>Room:</strong> ${ws.room}</p>
        <p class="workshop-meta"><strong>Capacity Left:</strong> <span class="capacity-value">${ws.capacity}</span></p>
        <span class="${badgeClass}">${badgeLabel}</span>
      </div>
      <button type="button" class="btn btn-primary reserve-btn" ${isFull ? "disabled" : ""}>
        ${isFull ? "Workshop Full" : "Sign Up / Reserve Seat"}
      </button>
    `;

    const reserveBtn = card.querySelector(".reserve-btn");
    reserveBtn.addEventListener("click", async () => {
      const activeUser = ensureAuthenticatedOrAlert() || currentUser;
      if (!activeUser) return;

      reserveBtn.disabled = true;

      try {
        const response = await fetch("/registerWorkshop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workshopId: ws.id,
            username: activeUser
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          alert(data.message || "Could not reserve seat.");
          await fetchAndDisplayWorkshops(container, activeUser);
          return;
        }

        alert(data.message || "Seat reserved!");
        await fetchAndDisplayWorkshops(container, activeUser);
      } catch (err) {
        alert("Error while reserving seat.");
        reserveBtn.disabled = false;
      }
    });

    container.appendChild(card);
  });
}

async function fetchAndDisplayWorkshops(container, currentUser) {
  const response = await fetch("/getWorkshops");
  const data = await response.json();
  if (!response.ok || !data.success) {
    container.innerHTML = "<p class='placeholder-text'>Failed to load workshops.</p>";
    return;
  }
  renderWorkshops(data.workshops, container, currentUser);
}

function initDashboardPage() {
  const workshopsSection = document.getElementById("workshopsSection");
  const loadWorkshopsBtn = document.getElementById("loadWorkshopsBtn");
  const adminBtn = document.getElementById("adminBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const currentUserBadge = document.getElementById("currentUserBadge");

  if (!workshopsSection || !loadWorkshopsBtn) return;

  const user = ensureAuthenticatedOrAlert();
  if (!user) return;

  if (currentUserBadge) {
    currentUserBadge.textContent = `Logged in as: ${user}`;
  }

  loadWorkshopsBtn.addEventListener("click", async () => {
    const activeUser = ensureAuthenticatedOrAlert();
    if (!activeUser) return;
    await fetchAndDisplayWorkshops(workshopsSection, activeUser);
  });

  adminBtn?.addEventListener("click", () => {
    window.location.href = "/admin";
  });

  logoutBtn?.addEventListener("click", () => {
    clearLoggedInUser();
    window.location.href = "/pages/login.html";
  });
}

// --- ADMIN PAGE (admin.html) LOGIC ---
async function initAdminPage() {
  const summaryBody = document.getElementById("summaryTableBody");
  const reservationsBody = document.getElementById("reservationsTableBody");
  const refreshBtn = document.getElementById("refreshAdminBtn");

  if (!summaryBody || !reservationsBody) return;

  async function loadAdminDetails() {
    try {
      const response = await fetch("/workshopDetails");
      const data = await response.json();

      if (!response.ok || !data.success) {
        summaryBody.innerHTML = "<tr><td colspan='6'>Failed to load workshop details.</td></tr>";
        reservationsBody.innerHTML = "<tr><td colspan='5'>Failed to load reservations.</td></tr>";
        return;
      }

      summaryBody.innerHTML = "";
      (data.workshops || []).forEach((w) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${w.workshop_id}</td>
          <td>${w.workshop_name}</td>
          <td>${w.room}</td>
          <td>${w.seats_taken}</td>
          <td>${w.remaining_capacity}</td>
          <td>${w.reserved_by || "None yet"}</td>
        `;
        summaryBody.appendChild(tr);
      });

      reservationsBody.innerHTML = "";
      const reservations = data.reservations || [];
      if (reservations.length === 0) {
        reservationsBody.innerHTML = "<tr><td colspan='5'>No seats reserved yet.</td></tr>";
      } else {
        reservations.forEach((r, idx) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${r.workshop_id}</td>
            <td>${r.workshop_name}</td>
            <td>${r.room}</td>
            <td>${r.username}</td>
          `;
          reservationsBody.appendChild(tr);
        });
      }
    } catch (err) {
      summaryBody.innerHTML = "<tr><td colspan='6'>Error loading data.</td></tr>";
      reservationsBody.innerHTML = "<tr><td colspan='5'>Error loading data.</td></tr>";
    }
  }

  refreshBtn?.addEventListener("click", loadAdminDetails);
  await loadAdminDetails();
}

document.addEventListener("DOMContentLoaded", () => {
  initAuthPage();
  initDashboardPage();
  initAdminPage();
});
