/**
 * LuxeParts Reports Controller
 * Manages financial data fetching, dark-themed Chart.js rendering, and VIP PDF exports.
 */
class ReportsManager {
  constructor() {
    this.token = localStorage.getItem("token");
    this.formatter = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    });

    this.brandChartInstance = null;
    this.roleChartInstance = null;
    this.currentData = null;

    // Custom Chart.js Plugin to ensure charts have a dark background when exported to PDF
    this.customCanvasBackgroundColor = {
      id: "customCanvasBackgroundColor",
      beforeDraw: (chart, args, options) => {
        const { ctx } = chart;
        ctx.save();
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = options.color || "#111111"; // LuxeParts Deep Charcoal
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
      },
    };

    this.init();
  }

  init() {
    if (!this.token) window.location.href = "login.html";

    document.getElementById("logoutBtn").addEventListener("click", () => {
      localStorage.removeItem("token");
      window.location.href = "login.html";
    });

    const menuToggle = document.getElementById("menuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () =>
        document.getElementById("sidebar").classList.toggle("active"),
      );
    }

    document
      .getElementById("generateBtn")
      .addEventListener("click", () => this.fetchReportData());
    document
      .getElementById("dateRange")
      .addEventListener("change", () => this.fetchReportData());
    document
      .getElementById("downloadPdfBtn")
      .addEventListener("click", () => this.generatePDF());

    // Load initial data
    this.fetchReportData();
  }

  async fetchReportData() {
    const days = document.getElementById("dateRange").value;
    const btn = document.getElementById("generateBtn");
    const originalText = btn.innerHTML;

    // Loading State
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Cargando...';
    btn.disabled = true;

    try {
      const res = await fetch(`/api/reports/summary?days=${days}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });

      if (res.ok) {
        const data = await res.json();
        this.currentData = data;
        this.updateSummaryTable(data.summary);
        this.renderBrandChart(data.salesByBrand);
        this.renderRoleChart(data.salesByRole);
      } else {
        alert("LuxeParts: Error al obtener los datos del reporte.");
      }
    } catch (error) {
      console.error("Report fetch error:", error);
      alert("LuxeParts: Error de conexión con el servidor de análisis.");
    } finally {
      btn.innerHTML = originalText;
      btn.disabled = false;
    }
  }

  updateSummaryTable(summary) {
    if (!summary) return;
    document.getElementById("valTotalVentas").textContent =
      this.formatter.format(summary.total_revenue || 0);
    document.getElementById("valTotalTickets").textContent =
      summary.total_tickets || 0;
    document.getElementById("valTicketPromedio").textContent =
      this.formatter.format(summary.average_ticket || 0);
  }

  renderBrandChart(brandData) {
    const ctx = document.getElementById("brandChart").getContext("2d");
    if (this.brandChartInstance) this.brandChartInstance.destroy();

    const labels =
      brandData?.length > 0
        ? brandData.map((b) => b.brand || "Generales")
        : ["Sin Datos"];
    const data =
      brandData?.length > 0 ? brandData.map((b) => b.total_sales) : [0];

    this.brandChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Ingresos ($)",
            data: data,
            backgroundColor: "rgba(197, 160, 89, 0.8)", // LuxeParts Gold
            borderColor: "#c5a059",
            borderWidth: 1,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          customCanvasBackgroundColor: { color: "#1a1a1a" }, // Export background
        },
        scales: {
          x: { ticks: { color: "#8e9bb0" }, grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: {
              color: "#8e9bb0",
              callback: (val) => this.formatter.format(val),
            },
            grid: { color: "rgba(255,255,255,0.05)" },
          },
        },
      },
      plugins: [this.customCanvasBackgroundColor],
    });
  }

  renderRoleChart(roleData) {
    const ctx = document.getElementById("roleChart").getContext("2d");
    if (this.roleChartInstance) this.roleChartInstance.destroy();

    const labels =
      roleData?.length > 0
        ? roleData.map((r) =>
            r.role === "Workshop" ? "Taller (Mayoreo)" : "Público General",
          )
        : ["Sin Datos"];
    const data =
      roleData?.length > 0 ? roleData.map((r) => r.total_sales) : [1];

    // LuxeParts Palette: Gold vs Deep Silver
    const colors =
      roleData?.length > 0
        ? roleData.map((r) => (r.role === "Workshop" ? "#c5a059" : "#475569"))
        : ["#1a1a1a"];

    this.roleChartInstance = new Chart(ctx, {
      type: "doughnut", // Doughnut looks more premium than pie
      data: {
        labels: labels,
        datasets: [
          {
            data: data,
            backgroundColor: colors,
            borderColor: "#111", // Matches background
            borderWidth: 4,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "70%", // Thin elegant ring
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#e2e8f0", padding: 20 },
          },
          customCanvasBackgroundColor: { color: "#1a1a1a" },
        },
      },
      plugins: [this.customCanvasBackgroundColor],
    });
  }

  generatePDF() {
    if (!this.currentData) return;

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const selectEl = document.getElementById("dateRange");
    const daysText = selectEl.options[selectEl.selectedIndex].text;

    // --- Premium PDF Header ---
    doc.setFillColor(26, 26, 26); // Deep Charcoal
    doc.rect(0, 0, 210, 40, "F");

    doc.setTextColor(197, 160, 89); // Gold
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("LUXEPARTS", 14, 20);

    doc.setTextColor(226, 232, 240); // Silver
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Reporte Ejecutivo de Rendimiento", 14, 28);

    doc.setFontSize(10);
    doc.text(
      `Período: ${daysText} | Generado: ${new Date().toLocaleDateString("es-MX")}`,
      14,
      34,
    );

    // Reset text color for body
    doc.setTextColor(20, 20, 20);

    // --- Charts ---
    // Grab Charts as Images (They will have dark backgrounds thanks to our plugin)
    const brandCanvas = document.getElementById("brandChart");
    const roleCanvas = document.getElementById("roleChart");

    const brandImg = brandCanvas.toDataURL("image/jpeg", 1.0);
    const roleImg = roleCanvas.toDataURL("image/jpeg", 1.0);

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Ingresos por Marca de Vehículo", 14, 55);
    doc.addImage(brandImg, "JPEG", 14, 60, 90, 60);

    doc.text("Distribución de Mercado", 110, 55);
    doc.addImage(roleImg, "JPEG", 110, 60, 80, 60);

    // --- Financial Summary Table ---
    doc.text("Resumen de Operaciones", 14, 135);

    const tableData = [
      [
        "Total Ingresos Brutos",
        this.formatter.format(this.currentData.summary.total_revenue || 0),
      ],
      [
        "Transacciones (Tickets)",
        (this.currentData.summary.total_tickets || 0).toString(),
      ],
      [
        "Ticket Promedio",
        this.formatter.format(this.currentData.summary.average_ticket || 0),
      ],
    ];

    doc.autoTable({
      startY: 140,
      head: [["Métrica Financiera", "Valor Calculado"]],
      body: tableData,
      theme: "grid",
      headStyles: {
        fillColor: [197, 160, 89], // Gold Header
        textColor: [0, 0, 0],
        fontStyle: "bold",
      },
      styles: { fontSize: 12, cellPadding: 8 },
      alternateRowStyles: { fillColor: [248, 249, 250] },
      columnStyles: {
        1: { halign: "right", fontStyle: "bold" }, // Align numbers to the right
      },
    });

    // Save
    doc.save(`LuxeParts_ReporteEjecutivo_${new Date().getTime()}.pdf`);
  }
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  new ReportsManager();
});
