/**
 * LuxeParts Inventory Controller
 * Handles dynamic filtering, CRUD operations, and table rendering for the master catalog.
 */
class InventoryManager {
  constructor() {
    this.token = localStorage.getItem("token");
    this.formatter = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    });
    this.init();
  }

  async init() {
    if (!this.token) window.location.href = "login.html";
    this.setupEventListeners();
    await this.loadFilters();
    await this.loadInventory();
  }

  setupEventListeners() {
    document.getElementById("logoutBtn").addEventListener("click", () => {
      localStorage.removeItem("token");
      window.location.href = "login.html";
    });

    // Modals
    document.getElementById("newProductBtn").addEventListener("click", () => {
      document.getElementById("productForm").reset();
      document.getElementById("productModal").classList.remove("hidden");
    });
    document
      .getElementById("closeProductModal")
      .addEventListener("click", () =>
        document.getElementById("productModal").classList.add("hidden"),
      );
    document.getElementById("closeEditModal").addEventListener("click", () => {
      document.getElementById("editModal").classList.add("hidden");
    });

    // Form Submits
    document
      .getElementById("productForm")
      .addEventListener("submit", (e) => this.handleSaveProduct(e));
    document
      .getElementById("editForm")
      .addEventListener("submit", (e) => this.handleEditSubmit(e));

    // Filters & Search (Debounced)
    const reload = () => this.loadInventory();
    document
      .getElementById("searchInput")
      .addEventListener("input", this.debounce(reload, 400));
    document.getElementById("filterBrand").addEventListener("change", reload);
    document.getElementById("filterModel").addEventListener("change", reload);
    document.getElementById("filterType").addEventListener("change", reload);

    // Reset Filters
    document.getElementById("resetFilters").addEventListener("click", () => {
      document.getElementById("searchInput").value = "";
      document.getElementById("filterBrand").value = "";
      document.getElementById("filterModel").value = "";
      document.getElementById("filterType").value = "";
      reload();
    });
    // Mobile Sidebar Toggle
    const menuToggle = document.getElementById("menuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", () => {
        document.getElementById("sidebar").classList.toggle("active");
      });
    }
  }

  debounce(func, wait) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func(...args), wait);
    };
  }

  async loadFilters() {
    try {
      const res = await fetch("/api/inventory/filters", {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      const data = await res.json();

      this.populateSelect("filterBrand", data.brands);
      this.populateSelect("filterModel", data.models);
      this.populateSelect("filterType", data.partTypes);
    } catch (error) {
      console.error("LuxeParts: Error loading filters", error);
    }
  }

  populateSelect(elementId, items) {
    const select = document.getElementById(elementId);
    // Keep the first default option, remove the rest
    while (select.options.length > 1) {
      select.remove(1);
    }

    items.forEach((item) => {
      if (item) {
        // Prevent empty strings from becoming options
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        select.appendChild(option);
      }
    });
  }

  async loadInventory() {
    const search = document.getElementById("searchInput").value;
    const brand = document.getElementById("filterBrand").value;
    const model = document.getElementById("filterModel").value;
    const type = document.getElementById("filterType").value;

    let query = `/api/inventory/parts?search=${search}&brand=${brand}&model=${model}&part_type=${type}`;

    try {
      const res = await fetch(query, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      const parts = await res.json();
      this.renderTable(parts);
    } catch (error) {
      console.error("LuxeParts: Error loading inventory", error);
    }
  }

  renderTable(parts) {
    const tbody = document.getElementById("inventoryTableBody");
    tbody.innerHTML = "";

    if (parts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 3rem; color: var(--text-muted); font-style: italic;">No se encontraron refacciones con los filtros actuales.</td></tr>`;
      return;
    }

    parts.forEach((part) => {
      // Dynamic color-coded stock badges
      let stockClass = "badge-good";
      if (part.stock <= 0) stockClass = "badge-danger";
      else if (part.stock <= 5) stockClass = "badge-warning";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td style="color: var(--text-muted); font-family: monospace;">${part.sku}</td>
        <td style="font-weight: 500; color: var(--text-main);">${part.name}</td>
        <td style="font-size: 0.9rem;">${part.compatibility}</td>
        <td>${this.formatter.format(part.retail_price)}</td>
        <td style="color: var(--primary-gold);">${this.formatter.format(part.workshop_price)}</td>
        <td><span class="badge ${stockClass}">${part.stock} Und.</span></td>
        <td style="text-align: right;">
            <button class="action-btn edit" onclick="inventoryManager.openEditModal(${part.id}, ${part.retail_price}, ${part.workshop_price}, ${part.stock})" title="Actualizar Precios/Stock">
                <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="action-btn delete" onclick="inventoryManager.deletePart(${part.id})" title="Eliminar Refacción">
                <i class="fa-solid fa-trash"></i>
            </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async handleSaveProduct(e) {
    e.preventDefault();
    const payload = {
      sku: document.getElementById("pSku").value,
      name: document.getElementById("pName").value,
      part_type: document.getElementById("pType").value,
      brand: document.getElementById("pBrand").value,
      model: document.getElementById("pModel").value,
      compatibility: document.getElementById("pComp").value,
      retail_price: document.getElementById("pRetail").value,
      workshop_price: document.getElementById("pWorkshop").value,
      stock: document.getElementById("pStock").value,
    };

    try {
      const res = await fetch("/api/inventory/parts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        document.getElementById("productModal").classList.add("hidden");
        await this.loadFilters();
        await this.loadInventory();
      } else {
        const data = await res.json();
        alert(
          `LuxeParts Error: ${data.message || "No se pudo guardar la refacción"}`,
        );
      }
    } catch (error) {
      alert("LuxeParts: Error de red al intentar guardar.");
    }
  }

  async deletePart(id) {
    if (
      !confirm(
        "¿Confirma la eliminación permanente de esta refacción del catálogo?",
      )
    )
      return;

    try {
      const res = await fetch(`/api/inventory/parts/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.token}` },
      });

      if (res.ok) {
        this.loadInventory();
      } else {
        const data = await res.json();
        alert(`LuxeParts Error: ${data.error}`);
      }
    } catch (error) {
      alert("LuxeParts: Error de red al eliminar el producto.");
    }
  }

  openEditModal(id, retail, workshop, stock) {
    document.getElementById("eId").value = id;
    document.getElementById("eRetail").value = retail;
    document.getElementById("eWorkshop").value = workshop;
    document.getElementById("eStock").value = stock;
    document.getElementById("editModal").classList.remove("hidden");
  }

  async handleEditSubmit(e) {
    e.preventDefault();
    const id = document.getElementById("eId").value;
    const payload = {
      retail_price: document.getElementById("eRetail").value,
      workshop_price: document.getElementById("eWorkshop").value,
      stock: document.getElementById("eStock").value,
    };

    try {
      const res = await fetch(`/api/inventory/parts/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        document.getElementById("editModal").classList.add("hidden");
        this.loadInventory();
      } else {
        const data = await res.json();
        alert(
          `LuxeParts Error: ${data.error || "No se pudo actualizar la refacción"}`,
        );
      }
    } catch (error) {
      alert("LuxeParts: Error de red al actualizar.");
    }
  }
}

// Initialize
let inventoryManager;
document.addEventListener("DOMContentLoaded", () => {
  inventoryManager = new InventoryManager();
});
