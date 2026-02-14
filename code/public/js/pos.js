/**
 * LuxeParts POS Controller
 * Manages cart state, customer selection, pricing logic, and PDF receipt generation.
 */
class POSManager {
  constructor() {
    this.token = localStorage.getItem("token");
    this.formatter = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    });

    this.cart = [];
    this.selectedCustomer = null;

    this.init();
  }

  init() {
    if (!this.token) window.location.href = "login.html";
    this.setupEventListeners();
    this.loadInitialParts();
  }

  setupEventListeners() {
    document.getElementById("logoutBtn").addEventListener("click", () => {
      localStorage.removeItem("token");
      window.location.href = "login.html";
    });

    // Mobile Sidebar Toggle
    const menuToggle = document.getElementById("menuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () => {
        document.getElementById("sidebar").classList.toggle("active");
      });
    }
    // ----------------------

    // Logout
    document.getElementById("logoutBtn").addEventListener("click", () => {
      localStorage.removeItem("token");
      window.location.href = "login.html";
    });

    // Debounced Searches
    const searchPartsInput = document.getElementById("partSearch");
    searchPartsInput.addEventListener("input", (e) =>
      this.debounce(() => this.searchParts(e.target.value), 300)(),
    );

    const searchCustomerInput = document.getElementById("customerSearch");
    searchCustomerInput.addEventListener("input", (e) => {
      if (e.target.value.length > 2) this.searchCustomers(e.target.value);
      else document.getElementById("customerSearchResults").innerHTML = "";
    });

    document
      .getElementById("clearCustomerBtn")
      .addEventListener("click", () => this.clearCustomer());

    // Modal Events
    document.getElementById("newCustomerBtn").addEventListener("click", () => {
      document.getElementById("customerModal").classList.remove("hidden");
    });
    document.getElementById("closeModalBtn").addEventListener("click", () => {
      document.getElementById("customerModal").classList.add("hidden");
    });
    document
      .getElementById("newCustomerForm")
      .addEventListener("submit", (e) => this.createNewCustomer(e));

    // Checkout
    document
      .getElementById("processSaleBtn")
      .addEventListener("click", () => this.processCheckout());
  }

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // --- CUSTOMER LOGIC ---
  async searchCustomers(query) {
    try {
      const res = await fetch(`/api/pos/customers/search?q=${query}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      const customers = await res.json();
      const resultsDiv = document.getElementById("customerSearchResults");
      resultsDiv.innerHTML = "";

      customers.forEach((c) => {
        const div = document.createElement("div");
        // Display role visually in dropdown
        const roleText = c.role === "Workshop" ? "Taller" : "Público";
        div.innerHTML = `<strong>${c.name}</strong> <span style="color:var(--primary-gold); float:right;">${roleText}</span><br><small>${c.phone}</small>`;
        div.onclick = () => this.selectCustomer(c);
        resultsDiv.appendChild(div);
      });
    } catch (e) {
      console.error("Error fetching customers:", e);
    }
  }

  async createNewCustomer(e) {
    e.preventDefault();
    const customerData = {
      name: document.getElementById("ncName").value,
      phone: document.getElementById("ncPhone").value,
      email: document.getElementById("ncEmail").value,
      role: document.getElementById("ncRole").value,
    };

    try {
      const res = await fetch("/api/pos/customers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(customerData),
      });

      if (res.ok) {
        const newCustomer = await res.json();
        document.getElementById("customerModal").classList.add("hidden");
        document.getElementById("newCustomerForm").reset();
        this.selectCustomer(newCustomer);
        alert("Cliente VIP registrado exitosamente.");
      }
    } catch (e) {
      console.error("Error creating customer:", e);
    }
  }

  selectCustomer(customer) {
    this.selectedCustomer = customer;
    document.getElementById("customerSearch").value = "";
    document.getElementById("customerSearch").classList.add("hidden");
    document.getElementById("customerSearchResults").innerHTML = "";
    document.getElementById("newCustomerBtn").classList.add("hidden");

    const display = document.getElementById("selectedCustomerDisplay");
    display.classList.remove("hidden");
    document.getElementById("sc-name").textContent = customer.name;
    document.getElementById("sc-role").textContent =
      customer.role === "Workshop" ? "TALLER (MAYOREO)" : "PÚBLICO GENERAL";

    this.updateCartUI();
  }

  clearCustomer() {
    this.selectedCustomer = null;
    document.getElementById("selectedCustomerDisplay").classList.add("hidden");
    document.getElementById("customerSearch").classList.remove("hidden");
    document.getElementById("newCustomerBtn").classList.remove("hidden");
    this.updateCartUI();
  }

  // --- PARTS & INVENTORY ---
  async loadInitialParts() {
    this.searchParts("");
  }

  async searchParts(query) {
    try {
      const res = await fetch(`/api/pos/parts/search?q=${query}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      const parts = await res.json();
      const grid = document.getElementById("partsGrid");
      grid.innerHTML = "";

      parts.forEach((part) => {
        const isOutOfStock = part.stock <= 0;
        const displayPrice =
          this.selectedCustomer?.role === "Workshop"
            ? part.workshop_price
            : part.retail_price;

        const card = document.createElement("div");
        card.className = `part-card ${isOutOfStock ? "disabled" : ""}`;
        card.innerHTML = `
                    <h4>${part.name}</h4>
                    <div class="sku">SKU: ${part.sku}</div>
                    <div class="price">${this.formatter.format(displayPrice)}</div>
                    <span class="stock-badge ${isOutOfStock ? "out-of-stock" : "in-stock"}">
                        ${isOutOfStock ? "AGOTADO" : `${part.stock} Disp.`}
                    </span>
                `;

        if (!isOutOfStock) {
          card.onclick = () => this.addToCart(part);
        }
        grid.appendChild(card);
      });
    } catch (e) {
      console.error("Error searching parts:", e);
    }
  }

  // --- CART LOGIC ---
  addToCart(part) {
    if (!this.selectedCustomer) {
      alert(
        "LuxeParts: Por favor, seleccione un cliente para aplicar la tarifa correcta.",
      );
      return;
    }

    const existingItem = this.cart.find((item) => item.id === part.id);
    if (existingItem) {
      if (existingItem.quantity < part.stock) existingItem.quantity++;
      else alert("Stock máximo alcanzado para este artículo.");
    } else {
      this.cart.push({ ...part, quantity: 1 });
    }
    this.updateCartUI();
  }

  updateCartQuantity(id, delta) {
    const item = this.cart.find((i) => i.id === id);
    if (!item) return;

    item.quantity += delta;
    if (item.quantity <= 0) {
      this.cart = this.cart.filter((i) => i.id !== id);
    } else if (item.quantity > item.stock) {
      item.quantity = item.stock;
      alert("Stock máximo alcanzado.");
    }
    this.updateCartUI();
  }

  updateCartUI() {
    const cartDiv = document.getElementById("cartItems");
    const btn = document.getElementById("processSaleBtn");
    cartDiv.innerHTML = "";

    if (this.cart.length === 0 || !this.selectedCustomer) {
      cartDiv.innerHTML = `
        <div class="empty-cart-msg">
            <i class="fa-solid fa-cart-shopping"></i>
            <p>Seleccione un cliente y agregue productos.</p>
        </div>`;
      btn.disabled = true;
      btn.textContent = "COBRAR $0.00";
      document.getElementById("cartSubtotal").textContent = "$0.00";
      document.getElementById("cartTax").textContent = "$0.00";
      document.getElementById("cartTotal").textContent = "$0.00";
      return;
    }

    let subtotal = 0;

    this.cart.forEach((item) => {
      const price =
        this.selectedCustomer.role === "Workshop"
          ? parseFloat(item.workshop_price)
          : parseFloat(item.retail_price);
      const itemTotal = price * item.quantity;
      subtotal += itemTotal;
      item.current_price = price;

      const div = document.createElement("div");
      div.className = "cart-item";
      div.innerHTML = `
                <div class="cart-item-info">
                    <div>${item.quantity}x ${item.name}</div>
                    <small>${this.formatter.format(price)} c/u</small>
                </div>
                <div class="cart-item-actions">
                    <button class="qty-btn" onclick="posManager.updateCartQuantity(${item.id}, -1)">-</button>
                    <span style="font-weight: bold; width: 80px; text-align: right;">${this.formatter.format(itemTotal)}</span>
                    <button class="qty-btn" onclick="posManager.updateCartQuantity(${item.id}, 1)">+</button>
                </div>
            `;
      cartDiv.appendChild(div);
    });

    const tax = subtotal * 0.16;
    const grandTotal = subtotal + tax;
    this.currentTotals = { subtotal, tax, grandTotal };

    document.getElementById("cartSubtotal").textContent =
      this.formatter.format(subtotal);
    document.getElementById("cartTax").textContent = this.formatter.format(tax);
    document.getElementById("cartTotal").textContent =
      this.formatter.format(grandTotal);

    btn.disabled = false;
    btn.textContent = `COBRAR ${this.formatter.format(grandTotal)}`;
  }

  // --- CHECKOUT & PDF ---
  async processCheckout() {
    if (!confirm("¿Desea finalizar y emitir el ticket de venta?")) return;

    const checkoutData = {
      customerId: this.selectedCustomer.id,
      total: this.currentTotals.grandTotal,
      cart: this.cart.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        price: item.current_price,
      })),
    };

    try {
      const res = await fetch("/api/pos/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(checkoutData),
      });

      if (res.ok) {
        const data = await res.json();
        this.generatePDF(data.saleId);

        this.cart = [];
        this.clearCustomer();
        this.loadInitialParts();
      } else {
        const error = await res.json();
        alert(error.error || "Error al procesar la venta.");
      }
    } catch (error) {
      console.error(error);
      alert("LuxeParts: Error de red al procesar la venta.");
    }
  }

  generatePDF(saleId) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // LuxeParts Gold Header
    doc.setFillColor(26, 26, 26); // Deep Charcoal background for header strip
    doc.rect(0, 0, 210, 35, "F");

    doc.setTextColor(197, 160, 89); // Gold text
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("LUXEPARTS", 105, 18, null, null, "center");

    doc.setTextColor(226, 232, 240); // Silver mist text
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(
      "Especialistas en Refacciones de Lujo",
      105,
      26,
      null,
      null,
      "center",
    );

    // Reset text color for body
    doc.setTextColor(20, 20, 20);

    doc.setFontSize(10);
    doc.text(`Ticket ID: #TX-${saleId.toString().padStart(5, "0")}`, 15, 50);
    doc.text(`Fecha: ${new Date().toLocaleString("es-MX")}`, 15, 57);

    const roleStr =
      this.selectedCustomer.role === "Workshop"
        ? "Taller Mecánico"
        : "Público General";
    doc.text(`Cliente: ${this.selectedCustomer.name} (${roleStr})`, 15, 64);

    const tableColumn = ["Cant", "Descripción", "P. Unitario", "Importe"];
    const tableRows = [];

    this.cart.forEach((item) => {
      const rowData = [
        item.quantity,
        item.name,
        this.formatter.format(item.current_price),
        this.formatter.format(item.current_price * item.quantity),
      ];
      tableRows.push(rowData);
    });

    // AutoTable with LuxeParts Theme
    doc.autoTable({
      startY: 75,
      head: [tableColumn],
      body: tableRows,
      theme: "grid",
      headStyles: {
        fillColor: [197, 160, 89], // Gold Header
        textColor: [0, 0, 0], // Black Text
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [248, 249, 250] },
      styles: { fontSize: 9 },
    });

    const finalY = doc.lastAutoTable.finalY + 15;

    doc.setFontSize(10);
    doc.text(
      `Subtotal: ${this.formatter.format(this.currentTotals.subtotal)}`,
      140,
      finalY,
    );
    doc.text(
      `IVA (16%): ${this.formatter.format(this.currentTotals.tax)}`,
      140,
      finalY + 7,
    );

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(197, 160, 89); // Gold Total
    doc.text(
      `TOTAL: ${this.formatter.format(this.currentTotals.grandTotal)}`,
      140,
      finalY + 18,
    );

    doc.setFontSize(10);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(100, 100, 100);
    doc.text(
      "¡Gracias por confiar en LuxeParts!",
      105,
      finalY + 40,
      null,
      null,
      "center",
    );

    doc.save(`Ticket_LuxeParts_TX${saleId}.pdf`);
  }
}

let posManager;
document.addEventListener("DOMContentLoaded", () => {
  posManager = new POSManager();
});
