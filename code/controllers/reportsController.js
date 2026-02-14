/**
 * LuxeParts Reporting Controller
 * Aggregates financial data for the executive PDF exports.
 */
const db = require("../config/db");

exports.getSummary = async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10) || 30;

    // Run heavy analytical queries concurrently
    const [[summaryRow], [brandRows], [roleRows]] = await Promise.all([
      db.execute(
        `
        SELECT 
            COALESCE(SUM(total), 0) as total_revenue,
            COUNT(id) as total_tickets,
            COALESCE(AVG(total), 0) as average_ticket
        FROM sales 
        WHERE sale_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      `,
        [days],
      ),

      db.execute(
        `
        SELECT p.brand, SUM(sd.quantity * sd.unit_price) as total_sales
        FROM sales_details sd
        JOIN parts p ON sd.part_id = p.id
        JOIN sales s ON sd.sale_id = s.id
        WHERE s.sale_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY p.brand
        ORDER BY total_sales DESC
        LIMIT 5
      `,
        [days],
      ),

      db.execute(
        `
        SELECT c.role, SUM(s.total) as total_sales
        FROM sales s
        JOIN customers c ON s.customer_id = c.id
        WHERE s.sale_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY c.role
      `,
        [days],
      ),
    ]);

    res.status(200).json({
      summary: summaryRow[0],
      salesByBrand: brandRows,
      salesByRole: roleRows,
    });
  } catch (error) {
    console.error("Report Generation Error:", error);
    res.status(500).json({ error: "Failed to aggregate financial report" });
  }
};
