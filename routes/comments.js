const express = require("express");
const db = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

router.post("/tickets/:id/comments", auth, (req, res) => {
  const ticketId = req.params.id;
  const { comment } = req.body;

  if (!comment || comment.trim() === "") {
    return res.status(400).json({ message: "Comment is required" });
  }

  const accessSql = `SELECT t.id, t.created_by, t.assigned_to FROM tickets t WHERE t.id = ?`;

  db.query(accessSql, [ticketId], (err, rows) => {
    if (err) return res.status(500).json({ message: err.message });

    if (rows.length === 0) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    const ticket = rows[0];
    const user = req.user;
    const allowed =
      user.role === "MANAGER" ||
      (user.role === "USER" && ticket.created_by === user.id) ||
      (user.role === "SUPPORT" && ticket.assigned_to === user.id);

    if (!allowed) {
      return res.status(403).json({ message: "Forbidden" });
    }

    db.query(
      "INSERT INTO ticket_comments (ticket_id, user_id, comment) VALUES (?, ?, ?)",
      [ticketId, user.id, comment],
      (err, result) => {
        if (err) return res.status(500).json({ message: err.message });

        const commentId = result.insertId;
        const sql = `SELECT tc.id, tc.comment, tc.created_at, u.id AS user_id, u.name, u.email, r.id AS role_id, r.name AS role_name
          FROM ticket_comments tc JOIN users u ON tc.user_id = u.id JOIN roles r ON u.role_id = r.id WHERE tc.id = ?`;

        db.query(sql, [commentId], (err, rows) => {
          if (err) return res.status(500).json({ message: err.message });

          const c = rows[0];

          res.status(201).json({
            id: c.id,
            comment: c.comment,
            user: {
              id: c.user_id,
              name: c.name,
              email: c.email,
              role: {
                id: c.role_id,
                name: c.role_name
              }
            },
            created_at: c.created_at
          });
        });
      }
    );
  });
});

router.get("/tickets/:id/comments", auth, (req, res) => {
  const ticketId = req.params.id;
  const user = req.user;
  const accessSql = `SELECT created_by, assigned_to FROM tickets WHERE id = ?`;

  db.query(accessSql, [ticketId], (err, rows) => {
    if (err) return res.status(500).json({ message: err.message });

    if (rows.length === 0) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    const ticket = rows[0];
    const allowed =
      user.role === "MANAGER" ||
      (user.role === "USER" && ticket.created_by === user.id) ||
      (user.role === "SUPPORT" && ticket.assigned_to === user.id);

    if (!allowed) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const sql = `SELECT tc.id, tc.comment, tc.created_at, u.id AS user_id, u.name, u.email, r.id AS role_id, r.name AS role_name
      FROM ticket_comments tc JOIN users u ON tc.user_id = u.id JOIN roles r ON u.role_id = r.id WHERE tc.ticket_id = ? ORDER BY tc.created_at ASC`;

    db.query(sql, [ticketId], (err, comments) => {
      if (err) return res.status(500).json({ message: err.message });

      const formatted = comments.map(c => ({
        id: c.id,
        comment: c.comment,
        user: {
          id: c.user_id,
          name: c.name,
          email: c.email,
          role: {
            id: c.role_id,
            name: c.role_name
          }
        },
        created_at: c.created_at
      }));

      res.json(formatted);
    });
  });
});



router.patch("/comments/:id", auth, (req, res) => {
  const commentId = req.params.id;
  const { comment } = req.body;
  const user = req.user;

  if (!comment || comment.trim() === "") {
    return res.status(400).json({ message: "Comment is required" });
  }

  const sql = `SELECT tc.id, tc.user_id FROM ticket_comments tc WHERE tc.id = ?`;

  db.query(sql, [commentId], (err, rows) => {
    if (err) return res.status(500).json({ message: err.message });

    if (rows.length === 0) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const existing = rows[0];
    const allowed = user.role === "MANAGER" || existing.user_id === user.id;

    if (!allowed) {
      return res.status(403).json({ message: "Forbidden" });
    }

    db.query(
      "UPDATE ticket_comments SET comment = ? WHERE id = ?",
      [comment, commentId],
      err => {
        if (err) return res.status(500).json({ message: err.message });

        // Return updated comment
        const fullSql = `
          SELECT 
            tc.id, tc.comment, tc.created_at,
            u.id AS user_id, u.name, u.email,
            r.id AS role_id, r.name AS role_name
          FROM ticket_comments tc
          JOIN users u ON tc.user_id = u.id
          JOIN roles r ON u.role_id = r.id
          WHERE tc.id = ?
        `;

        db.query(fullSql, [commentId], (err, rows) => {
          if (err) return res.status(500).json({ message: err.message });

          const c = rows[0];

          res.json({
            id: c.id,
            comment: c.comment,
            user: {
              id: c.user_id,
              name: c.name,
              email: c.email,
              role: {
                id: c.role_id,
                name: c.role_name
              }
            },
            created_at: c.created_at
          });
        });
      }
    );
  });
});

router.delete("/comments/:id", auth, (req, res) => {
  const commentId = req.params.id;
  const user = req.user;
  const sql = `SELECT tc.id, tc.user_id FROM ticket_comments tc WHERE tc.id = ?`;

  db.query(sql, [commentId], (err, rows) => {
    if (err) return res.status(500).json({ message: err.message });

    if (rows.length === 0) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const existing = rows[0];
    const allowed = user.role === "MANAGER" || existing.user_id === user.id;

    if (!allowed) {
      return res.status(403).json({ message: "Forbidden" });
    }

    db.query("DELETE FROM ticket_comments WHERE id = ?", [commentId], err => {
      if (err) return res.status(500).json({ message: err.message });

      res.status(204).send();
    });
  });
});

module.exports = router;