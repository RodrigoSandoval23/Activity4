/**
 * LuxeParts Dashboard Controller
 * Handles aggregated statistics for the executive dashboard.
 */
const db = require("../config/db");

exports.getDashboardStats = async (req, res) => {
  try {
    // Execute all independent database queries concurrently for maximum performance
    const [
      [todaySalesRow],
      [stockAlertsRow],
      [topPartRow],
      [chartData],
      [recentTxns],
    ] = await Promise.all([
      db.execute(
        `SELECT COALESCE(SUM(total), 0) as total FROM sales WHERE DATE(sale_date) = CURDATE()`,
      ),
      db.execute(`SELECT COUNT(*) as count FROM parts WHERE stock < 5`),
      db.execute(`
        SELECT p.name, SUM(sd.quantity) as total_sold 
        FROM sales_details sd 
        JOIN parts p ON sd.part_id = p.id 
        GROUP BY p.id 
        ORDER BY total_sold DESC 
        LIMIT 1
      `),
      db.execute(`
        SELECT DATE_FORMAT(sale_date, '%Y-%m-%d') as date, SUM(total) as daily_total 
        FROM sales 
        WHERE sale_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) 
        GROUP BY date 
        ORDER BY date ASC
      `),
      db.execute(`
        SELECT s.id, c.role, s.total 
        FROM sales s 
        JOIN customers c ON s.customer_id = c.id 
        ORDER BY s.sale_date DESC 
        LIMIT 5
      `),
    ]);

    // Format the results
    const todaySales = todaySalesRow[0].total;
    const lowStockCount = stockAlertsRow[0].count;
    const topPart =
      topPartRow.length > 0 ? topPartRow[0] : { name: "N/A", total_sold: 0 };

    res.status(200).json({
      todaySales,
      lowStockCount,
      topPart,
      chartData,
      recentTransactions: recentTxns,
    });
  } catch (error) {
    console.error("Dashboard Aggregation Error:", error);
    res
      .status(500)
      .json({ message: "LuxeParts Server: Error fetching dashboard data" });
  }
};
