require("dotenv").config();
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");

const router = express.Router();
const SECRET = process.env.JWT_SECRET || "your_secret_key";
const SALT = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10;

const isBcryptHash = value => /^\$2[aby]\$\d{2}\$.{53}$/.test(value);

router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const sql = `SELECT users.*, roles.name AS role FROM users JOIN roles ON users.role_id = roles.id WHERE LOWER(email) = LOWER(?)`;

  db.query(sql, [email.trim()], async (err, results) => {
    if (err) {
      return res.status(500).json({ message: err.message });
    }

    if (results.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = results[0];
    let match = false;

    if (isBcryptHash(user.password)) {
      match = await bcrypt.compare(password, user.password);
    } else {
      match = password === user.password;
    }

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token });
  });
});

router.post("/register-admin", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const normalizedEmail = email.trim();

  const checkUserSql = "SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1";
  db.query(checkUserSql, [normalizedEmail], (checkUserErr, existingUsers) => {
    if (checkUserErr) {
      return res.status(500).json({ message: checkUserErr.message });
    }

    if (existingUsers.length > 0) {
      return res.status(409).json({ message: "User already exists" });
    }

    const getAdminRoleSql = `
      SELECT id, name
      FROM roles
      WHERE LOWER(name) IN ('admin', 'manager')
      ORDER BY CASE WHEN LOWER(name) = 'admin' THEN 0 ELSE 1 END
      LIMIT 1
    `;
    db.query(getAdminRoleSql, (roleErr, roleRows) => {
      if (roleErr) {
        return res.status(500).json({ message: roleErr.message });
      }

      const createUser = roleId => {
        (async () => {
          try {
            const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
            const insertUserSql = "INSERT INTO users (email, password, role_id) VALUES (?, ?, ?)";

            db.query(insertUserSql, [normalizedEmail, hashedPassword, roleId], insertErr => {
              if (insertErr) {
                return res.status(500).json({ message: insertErr.message });
              }

              return res.status(201).json({ message: "Admin user created successfully" });
            });
          } catch (hashErr) {
            return res.status(500).json({ message: hashErr.message });
          }
        })();
      };

      if (roleRows.length > 0) {
        return createUser(roleRows[0].id);
      }

      return res.status(400).json({
        message: "No ADMIN/MANAGER role found. Add MANAGER role in roles table first.",
      });
    });
  });
});

module.exports = router;