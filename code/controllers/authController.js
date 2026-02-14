/**
 * LuxeParts Authentication Controller
 * Handles secure employee registration and JWT-based login.
 */
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const Employee = require("../models/Employee");

const SALT_ROUNDS = 10;

exports.signup = async (req, res) => {
  try {
    const { name, phone, email, password } = req.body;

    const [existingUser] = await db.execute(
      "SELECT id FROM employees WHERE email = ?",
      [email],
    );
    if (existingUser.length > 0) {
      return res.status(409).json({ message: "Email is already registered" }); // 409 Conflict
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const newEmployee = new Employee(name, phone, email, hashedPassword);

    await db.execute(
      "INSERT INTO employees (name, phone, email, password) VALUES (?, ?, ?, ?)",
      [
        newEmployee.name,
        newEmployee.phone,
        newEmployee.email,
        newEmployee.password,
      ],
    );

    res.status(201).json({ message: "Employee registered successfully" });
  } catch (error) {
    console.error("Registration Database Error:", error);
    res.status(500).json({ error: "Server error during registration" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [users] = await db.execute(
      "SELECT * FROM employees WHERE email = ?",
      [email],
    );

    // Fail fast if user doesn't exist
    if (users.length === 0) {
      return res.status(401).json({ message: "Invalid access credentials" });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid access credentials" });
    }

    // Sign payload with secret
    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "8h" },
    );

    res.status(200).json({ token, message: "Authentication successful" });
  } catch (error) {
    console.error("Login Database Error:", error);
    res.status(500).json({ error: "Server error during authentication" });
  }
};
