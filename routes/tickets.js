const express = require("express");
const db = require("../db");
const auth = require("../middleware/auth");
const allowRoles = require("../middleware/roles");
const router = express.Router();
const validPriorities = ["LOW", "MEDIUM", "HIGH"];

router.post("/", auth, allowRoles("USER", "MANAGER"), (req, res) => {
  const { title, description, priority } = req.body;

  if (!title || title.length < 5) {
    res.status(400).json({ message: "Title must be at least 5 characters" });
    return;
  }
  if (!description || description.length < 10) {
    res.status(400).json({ message: "Description must be at least 10 characters" });
    return;
  }
  if (!validPriorities.includes(priority)) {
    res.status(400).json({ message: "Invalid priority" });
    return;
  }

  db.query(
    "INSERT INTO tickets (title, description, priority, created_by) VALUES (?, ?, ?, ?)",
    [title, description, priority, req.user.id],
    (err, result) => {
      if (err) {
        res.status(500).json({ message: err.message });
        return;
      }

      const ticketId = result.insertId;

      const sql = `SELECT t.id, t.title, t.description, t.status, t.priority, t.created_at,
        u.id AS user_id, u.name, u.email, r.id AS role_id, r.name AS role_name
        FROM tickets t
        JOIN users u ON t.created_by = u.id
        JOIN roles r ON u.role_id = r.id
        WHERE t.id = ?`;

      db.query(sql, [ticketId], (err, rows) => {
        if (err) {
          res.status(500).json({ message: err.message });
          return;
        }
        const t = rows[0];
        res.status(201).json({
          id: t.id,
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          created_by: {
            id: t.user_id,
            name: t.name,
            email: t.email,
            role: {
              id: t.role_id,
              name: t.role_name
            }
          },
          assigned_to: null,
          created_at: t.created_at
        });
      });
    }
  );
});

router.get("/", auth, (req, res) => {
  let sql = "";
  let params = [];

  if (req.user.role === "MANAGER") {
    sql = "SELECT * FROM tickets";
  } else if (req.user.role === "SUPPORT") {
    sql = "SELECT * FROM tickets WHERE assigned_to = ?";
    params = [req.user.id];
  } else {
    sql = "SELECT * FROM tickets WHERE created_by = ?";
    params = [req.user.id];
  }

  db.query(sql, params, (err, tickets) => {
    if (err) {
      res.status(500).json({ message: err.message });
      return;
    }
    if (tickets.length === 0) {
      res.json([]);
      return;
    }

    const ticketIds = tickets.map(t => t.id);
    const fullSql = `SELECT t.id, t.title, t.description, t.status, t.priority, t.created_at,
      cu.id AS created_id, cu.name AS created_name, cu.email AS created_email, cr.id AS created_role_id, cr.name AS created_role_name,
      au.id AS assigned_id, au.name AS assigned_name, au.email AS assigned_email, ar.id AS assigned_role_id, ar.name AS assigned_role_name
      FROM tickets t
      JOIN users cu ON t.created_by = cu.id
      JOIN roles cr ON cu.role_id = cr.id
      LEFT JOIN users au ON t.assigned_to = au.id
      LEFT JOIN roles ar ON au.role_id = ar.id
      WHERE t.id IN (?)`;

    db.query(fullSql, [ticketIds], (err, rows) => {
      if (err) {
        res.status(500).json({ message: err.message });
        return;
      }

      const formatted = rows.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        created_by: {
          id: t.created_id,
          name: t.created_name,
          email: t.created_email,
          role: {
            id: t.created_role_id,
            name: t.created_role_name
          }
        },
        assigned_to: t.assigned_id
          ? {
              id: t.assigned_id,
              name: t.assigned_name,
              email: t.assigned_email,
              role: {
                id: t.assigned_role_id,
                name: t.assigned_role_name
              }
            }
          : null,
        created_at: t.created_at
      }));

      res.json(formatted);
    });
  });
});

router.patch("/:id/assign", auth, allowRoles("MANAGER", "SUPPORT"), (req, res) => {
  const ticketId = req.params.id;
  const { userId } = req.body;

  if (!userId) {
    res.status(400).json({ message: "userId is required" });
    return;
  }

  db.query("SELECT id FROM tickets WHERE id = ?", [ticketId], (err, ticketRows) => {
    if (err) {
      res.status(500).json({ message: err.message });
      return;
    }
    if (ticketRows.length === 0) {
      res.status(404).json({ message: "Ticket not found" });
      return;
    }

    // Make sure the user exists
    const userSql = `
      SELECT users.id, roles.name AS role
      FROM users
      JOIN roles ON users.role_id = roles.id
      WHERE users.id = ?
    `;

    db.query(userSql, [userId], (err, userRows) => {
      if (err) {
        res.status(500).json({ message: err.message });
        return;
      }

      if (userRows.length === 0) {
        res.status(404).json({ message: "User not found" });
        return;
      }

      const userRole = userRows[0].role;
      if (userRole === "USER") {
        res.status(400).json({ message: "Cannot assign to USER role" });
        return;
      }

      db.query("UPDATE tickets SET assigned_to = ? WHERE id = ?", [userId, ticketId], (err) => {
        if (err) {
          res.status(500).json({ message: err.message });
          return;
        }

        db.query(`SELECT t.*, u.name, u.email, r.name AS role FROM tickets t 
          JOIN users u ON t.created_by = u.id JOIN roles r ON u.role_id = r.id WHERE t.id = ?`, 
          [ticketId], (err, rows) => {
          if (err) {
            res.status(500).json({ message: err.message });
            return;
          }
          res.json(rows[0]);
        });
      });
    });
  });
});

router.delete("/:id", auth, allowRoles("MANAGER"), (req, res) => {
  const ticketId = req.params.id;

  db.query("SELECT id FROM tickets WHERE id = ?", [ticketId], (err, rows) => {
    if (err) {
      res.status(500).json({ message: err.message });
      return;
    }

    if (rows.length === 0) {
      res.status(404).json({ message: "Ticket not found" });
      return;
    }

    db.query("DELETE FROM tickets WHERE id = ?", [ticketId], (err) => {
      if (err) {
        res.status(500).json({ message: err.message });
        return;
      }
      res.status(204).send();
    });
  });
});

module.exports = router;