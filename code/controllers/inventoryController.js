/**
 * LuxeParts Inventory Controller
 * Handles CRUD operations and dynamic searching for the master catalog.
 */
const db = require("../config/db");

exports.getParts = async (req, res) => {
  try {
    const { search, brand, model, part_type } = req.query;
    let query = "SELECT * FROM parts WHERE 1=1";
    const queryParams = [];

    if (search) {
      query += " AND (sku LIKE ? OR name LIKE ?)";
      queryParams.push(`%${search}%`, `%${search}%`);
    }
    if (brand) {
      query += " AND brand = ?";
      queryParams.push(brand);
    }
    if (model) {
      query += " AND model = ?";
      queryParams.push(model);
    }
    if (part_type) {
      query += " AND part_type = ?";
      queryParams.push(part_type);
    }

    query += " ORDER BY id DESC";

    const [parts] = await db.execute(query, queryParams);
    res.status(200).json(parts);
  } catch (error) {
    console.error("Error fetching inventory:", error);
    res.status(500).json({ error: "Failed to fetch inventory catalog" });
  }
};

exports.getFilterOptions = async (req, res) => {
  try {
    // Run concurrently for speed
    const [[brands], [models], [partTypes]] = await Promise.all([
      db.execute(
        "SELECT DISTINCT brand FROM parts WHERE brand IS NOT NULL AND brand != ''",
      ),
      db.execute(
        "SELECT DISTINCT model FROM parts WHERE model IS NOT NULL AND model != ''",
      ),
      db.execute(
        "SELECT DISTINCT part_type FROM parts WHERE part_type IS NOT NULL AND part_type != ''",
      ),
    ]);

    res.status(200).json({
      brands: brands.map((b) => b.brand),
      models: models.map((m) => m.model),
      partTypes: partTypes.map((p) => p.part_type),
    });
  } catch (error) {
    console.error("Filter Fetch Error:", error);
    res.status(500).json({ error: "Failed to fetch filter options" });
  }
};

exports.addPart = async (req, res) => {
  try {
    const {
      sku,
      name,
      brand,
      model,
      part_type,
      compatibility,
      retail_price,
      workshop_price,
      stock,
    } = req.body;

    const [existing] = await db.execute("SELECT id FROM parts WHERE sku = ?", [
      sku,
    ]);
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ message: "SKU already exists in the system" }); // 409 Conflict
    }

    await db.execute(
      `INSERT INTO parts (sku, name, brand, model, part_type, compatibility, retail_price, workshop_price, stock) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku,
        name,
        brand,
        model,
        part_type,
        compatibility,
        retail_price,
        workshop_price,
        stock,
      ],
    );
    res.status(201).json({ message: "Part added successfully" });
  } catch (error) {
    console.error("Add Part Error:", error);
    res.status(500).json({ error: "Failed to add new part" });
  }
};

exports.deletePart = async (req, res) => {
  try {
    const { id } = req.params;
    await db.execute("DELETE FROM parts WHERE id = ?", [id]);
    res.status(200).json({ message: "Part deleted successfully" });
  } catch (error) {
    // Graceful handling of relational database constraints
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(422).json({
        error:
          "Cannot delete: This part is linked to existing financial records. Please set stock to 0 instead.",
      });
    }
    console.error("Delete Part Error:", error);
    res.status(500).json({ error: "Failed to delete part" });
  }
};

exports.updatePart = async (req, res) => {
  try {
    const { id } = req.params;
    const { retail_price, workshop_price, stock } = req.body;

    await db.execute(
      `UPDATE parts SET retail_price = ?, workshop_price = ?, stock = ? WHERE id = ?`,
      [retail_price, workshop_price, stock, id],
    );

    res.status(200).json({ message: "Part inventory updated successfully" });
  } catch (error) {
    console.error("Update Part Error:", error);
    res.status(500).json({ error: "Failed to update part records" });
  }
};
