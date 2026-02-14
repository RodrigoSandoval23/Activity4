/**
 * LuxeParts Point of Sale Controller
 * Manages customer lookups and highly secure, transaction-based checkouts.
 */
const db = require("../config/db");

// --- CUSTOMER MANAGEMENT ---
exports.searchCustomers = async (req, res) => {
  try {
    const { q } = req.query;
    const searchTerm = `%${q}%`;
    const [customers] = await db.execute(
      "SELECT id, name, phone, email, role FROM customers WHERE name LIKE ? OR phone LIKE ? LIMIT 10",
      [searchTerm, searchTerm],
    );
    res.status(200).json(customers);
  } catch (error) {
    console.error("Customer Search Error:", error);
    res.status(500).json({ error: "Error searching customers" });
  }
};

exports.createCustomer = async (req, res) => {
  try {
    const { name, phone, email, role } = req.body;
    const [result] = await db.execute(
      "INSERT INTO customers (name, phone, email, role) VALUES (?, ?, ?, ?)",
      [name, phone, email, role || "General Public"],
    );
    res.status(201).json({ id: result.insertId, name, phone, email, role });
  } catch (error) {
    console.error("Customer Creation Error:", error);
    res.status(500).json({ error: "Error creating customer profile" });
  }
};

// --- INVENTORY MANAGEMENT ---
exports.searchParts = async (req, res) => {
  try {
    const { q } = req.query;
    const searchTerm = `%${q}%`;
    const [parts] = await db.execute(
      "SELECT * FROM parts WHERE sku LIKE ? OR name LIKE ? OR compatibility LIKE ? LIMIT 20",
      [searchTerm, searchTerm, searchTerm],
    );
    res.status(200).json(parts);
  } catch (error) {
    console.error("Inventory Search Error:", error);
    res.status(500).json({ error: "Error searching inventory" });
  }
};

// --- PROCESS SALE (TRANSACTION) ---
exports.processCheckout = async (req, res) => {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const { customerId, cart, total } = req.body;
    const employeeId = req.user.id;

    // 1. Create the Sale Header
    const [saleResult] = await connection.execute(
      "INSERT INTO sales (customer_id, employee_id, total) VALUES (?, ?, ?)",
      [customerId, employeeId, total],
    );
    const saleId = saleResult.insertId;

    // 2. Process each item with Row-Level Locking
    for (const item of cart) {
      const [partCheck] = await connection.execute(
        "SELECT stock FROM parts WHERE id = ? FOR UPDATE",
        [item.id],
      );

      if (partCheck.length === 0 || partCheck[0].stock < item.quantity) {
        throw new Error(`Insufficient stock for ${item.name}`);
      }

      // Insert line item
      await connection.execute(
        "INSERT INTO sales_details (sale_id, part_id, quantity, unit_price) VALUES (?, ?, ?, ?)",
        [saleId, item.id, item.quantity, item.price],
      );

      // Deduct stock
      await connection.execute(
        "UPDATE parts SET stock = stock - ? WHERE id = ?",
        [item.quantity, item.id],
      );
    }

    await connection.commit();
    res.status(200).json({ message: "Sale processed successfully", saleId });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Checkout Transaction Failed:", error);
    res
      .status(400)
      .json({
        error:
          error.message || "Transaction failed and was safely rolled back.",
      });
  } finally {
    if (connection) connection.release();
  }
};
