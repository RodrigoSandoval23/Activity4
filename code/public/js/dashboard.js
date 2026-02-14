/**
 * LuxeParts Dashboard Controller
 * Handles data fetching, UI updates, and Chart.js rendering.
 */
class DashboardManager {
  constructor() {
    this.token = localStorage.getItem("token");
    this.formatter = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    });
    this.chartInstance = null;

    this.init();
  }

  async init() {
    if (!this.token) {
      window.location.href = "login.html";
      return;
    }

    this.setupEventListeners();
    await this.fetchData();
  }

  setupEventListeners() {
    // Mobile Sidebar Toggle
    const menuToggle = document.getElementById("menuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () => {
        document.getElementById("sidebar").classList.toggle("active");
      });
    }

    // Secure Logout
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        localStorage.removeItem("token");
        window.location.href = "login.html";
      });
    }
  }

  async fetchData() {
    try {
      const response = await fetch("/api/dashboard/stats", {
        headers: { Authorization: `Bearer ${this.token}` },
      });

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("token");
        window.location.href = "login.html";
        return;
      }

      const data = await response.json();
      this.renderKPIs(data);
      this.renderChart(data.chartData);
      this.renderTransactions(data.recentTransactions);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
      // Failsafe UI update
      document.getElementById("todaySales").textContent = "Error";
      alert("LuxeParts: No se pudo cargar la información del servidor.");
    }
  }

  renderKPIs(data) {
    if (!data) return;

    document.getElementById("todaySales").textContent = this.formatter.format(
      data.todaySales || 0,
    );

    const alertEl = document.getElementById("stockAlerts");
    alertEl.innerHTML = `<i class="fa-regular fa-bell"></i> ${data.lowStockCount || 0} Ítems Bajos`;

    // Change color if stock alerts exist
    if (data.lowStockCount === 0) {
      alertEl.style.color = "var(--text-muted)";
      alertEl.style.background = "transparent";
      alertEl.style.border = "none";
    }

    document.getElementById("topPartName").textContent =
      data.topPart?.name || "N/A";
    document.getElementById("topPartUnits").textContent =
      `${data.topPart?.total_sold || 0} unidades`;
  }

  renderTransactions(transactions) {
    const list = document.getElementById("transactionList");
    list.innerHTML = "";

    if (!transactions || transactions.length === 0) {
      list.innerHTML =
        "<li class='loading-text'>No hay transacciones recientes.</li>";
      return;
    }

    transactions.forEach((tx) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span style="color: var(--text-muted)">#TX-${tx.id.toString().padStart(5, "0")} - <span style="color: var(--text-main)">${tx.role}</span></span>
        <strong style="color: var(--primary-gold)">${this.formatter.format(tx.total)}</strong>
      `;
      list.appendChild(li);
    });
  }

  renderChart(chartData) {
    if (!chartData) return;

    const ctx = document.getElementById("salesChart").getContext("2d");
    const labels = chartData.map((d) => d.date);
    const dataPoints = chartData.map((d) => d.daily_total);

    if (this.chartInstance) this.chartInstance.destroy();

    // Themed Chart.js Configuration
    this.chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Ventas Diarias",
            data: dataPoints,
            borderColor: "#c5a059", // LuxeParts Gold
            backgroundColor: "rgba(197, 160, 89, 0.1)", // Transparent Gold Fill
            borderWidth: 2,
            pointBackgroundColor: "#111",
            pointBorderColor: "#c5a059",
            pointBorderWidth: 2,
            pointRadius: 4,
            fill: true,
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(26, 26, 26, 0.9)",
            titleColor: "#c5a059",
            bodyColor: "#e2e8f0",
            borderColor: "rgba(197, 160, 89, 0.3)",
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: { color: "#8e9bb0" },
          },
          y: {
            beginAtZero: true,
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: {
              color: "#8e9bb0",
              callback: (val) => this.formatter.format(val),
            },
          },
        },
      },
    });
  }
}

// Initialize the dashboard on load
document.addEventListener("DOMContentLoaded", () => {
  new DashboardManager();
});
