/**
 * LuxeParts Core Server Configuration
 * Main entry point for the Node.js/Express backend API.
 */
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

// --- 1. Global Middleware ---
app.use(cors());
app.use(express.json()); // Parses incoming JSON payloads
app.use(express.static("public")); // Serves the frontend application files

// --- 2. Controller & Middleware Imports ---
const authMiddleware = require("./middleware/authMiddleware");
const authController = require("./controllers/authController");
const dashboardController = require("./controllers/dashboardController");
const posController = require("./controllers/posController");
const inventoryController = require("./controllers/inventoryController");
const reportsController = require("./controllers/reportsController");

// --- 3. API Routing ---

// Authentication Routes (Public)
app.post("/api/auth/signup", authController.signup);
app.post("/api/auth/login", authController.login);

// Dashboard Routes (Protected)
app.get(
  "/api/dashboard/stats",
  authMiddleware,
  dashboardController.getDashboardStats,
);

// Point of Sale (POS) Routes (Protected)
app.get(
  "/api/pos/customers/search",
  authMiddleware,
  posController.searchCustomers,
);
app.post("/api/pos/customers", authMiddleware, posController.createCustomer);
app.get("/api/pos/parts/search", authMiddleware, posController.searchParts);
app.post("/api/pos/checkout", authMiddleware, posController.processCheckout);

// Inventory Management Routes (Protected)
app.get("/api/inventory/parts", authMiddleware, inventoryController.getParts);
app.get(
  "/api/inventory/filters",
  authMiddleware,
  inventoryController.getFilterOptions,
);
app.post("/api/inventory/parts", authMiddleware, inventoryController.addPart);
app.put(
  "/api/inventory/parts/:id",
  authMiddleware,
  inventoryController.updatePart,
);
app.delete(
  "/api/inventory/parts/:id",
  authMiddleware,
  inventoryController.deletePart,
);

// Financial Reports Routes (Protected)
app.get("/api/reports/summary", authMiddleware, reportsController.getSummary);

// --- 4. Fallback Error Handling ---
// Catch-all for undefined API routes to prevent infinite client hangs
app.use("/api", (req, res) => {
  res.status(404).json({ error: "LuxeParts API: Endpoint not found." });
});
// --- 5. Server Initialization ---
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("=====================================================");
  console.log(` 💎 LuxeParts Management System Online`);
  console.log(` 🚀 Core API listening on port ${PORT}`);
  console.log(` 🔗 Access Portal: http://localhost:${PORT}/login.html`);
  console.log("=====================================================");
});
