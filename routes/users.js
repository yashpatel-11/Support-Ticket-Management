const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../db");
const auth = require("../middleware/auth");
const allowRoles = require("../middleware/roles");

const router = express.Router();

router.post("/", auth, allowRoles("MANAGER"), async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    res.status(400).json({ message: "All fields required" });
    return;
  }

  db.query("SELECT id FROM roles WHERE name=?", [role], async (err, roleRes) => {
    if (err) {
      res.status(500).json({ message: err.message });
      return;
    }

    if (!roleRes.length) {
      res.status(400).json({ message: "Invalid role" });
      return;
    }

    const roleId = roleRes[0].id;
    const hashed = await bcrypt.hash(password, 10);

    db.query(
      "INSERT INTO users (name,email,password,role_id) VALUES (?,?,?,?)",
      [name, email, hashed, roleId],
      (err, result) => {
        if (err) {
          res.status(500).json({ message: err.message });
          return;
        }
        res.status(201).json({
          id: result.insertId,
          name,
          email,
          role: { name: role }
        });
      }
    );
  });
});

router.get("/", auth, allowRoles("MANAGER"), (req, res) => {
  const sql = `
    SELECT users.id, users.name, users.email, roles.id AS role_id, roles.name AS role_name, users.created_at
    FROM users
    JOIN roles ON users.role_id = roles.id
  `;

  db.query(sql, (err, results) => {
    if (err) {
      res.status(500).json({ message: err.message });
      return;
    }

    const formatted = results.map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: {
        id: user.role_id,
        name: user.role_name
      },
      created_at: user.created_at
    }));

    res.json(formatted);
  });
});

module.exports = router;