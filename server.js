import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { authenticate } from "./middleware/authentication.js";
import { connectDb } from "./config/db.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const db = connectDb();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets from root (app.js, style.css) and pages directory
app.use(express.static(__dirname));
app.use("/pages", express.static(path.join(__dirname, "pages")));

// Page routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "pages", "login.html"));
});

app.get("/login.html", (req, res) => {
  res.sendFile(path.join(__dirname, "pages", "login.html"));
});

app.get("/index.html", (req, res) => {
  res.sendFile(path.join(__dirname, "pages", "index.html"));
});

app.get("/admin", (req, res) => {
  res.redirect("/pages/admin.html");
});

app.get("/admin.html", (req, res) => {
  res.sendFile(path.join(__dirname, "pages", "admin.html"));
});

// Signup endpoint
app.post("/signup", authenticate, (req, res) => {
  const { username, password } = req.body;
  const cleanUsername = String(username).trim();
  const cleanPassword = String(password);

  db.run(
    "INSERT INTO users (username, password) VALUES (?, ?)",
    [cleanUsername, cleanPassword],
    function (err) {
      if (err) {
        if (err.message && err.message.includes("UNIQUE constraint failed")) {
          return res.status(409).json({
            success: false,
            alertMessage: "uncssucsessful",
            message: "Username already exists."
          });
        }
        return res.status(500).json({
          success: false,
          alertMessage: "uncssucsessful",
          message: "Database error during signup."
        });
      }

      return res.status(201).json({
        success: true,
        userId: this.lastID,
        username: cleanUsername,
        message: "Account created successfully."
      });
    }
  );
});

// Login endpoint
app.post("/login", authenticate, (req, res) => {
  const { username, password } = req.body;
  const cleanUsername = String(username).trim();
  const cleanPassword = String(password);

  db.get(
    "SELECT id, username, password, workshop_id, workshop_name FROM users WHERE username = ?",
    [cleanUsername],
    (err, user) => {
      if (err) {
        return res.status(500).json({
          success: false,
          alertMessage: "uncssucsessful",
          message: "Database error during login."
        });
      }

      if (!user || user.password !== cleanPassword) {
        return res.status(401).json({
          success: false,
          alertMessage: "uncssucsessful",
          message: "Invalid username or password."
        });
      }

      return res.status(200).json({
        success: true,
        username: user.username,
        redirectTo: "/pages/index.html"
      });
    }
  );
});

// Get all workshops
app.get("/getWorkshops", (req, res) => {
  db.all(
    "SELECT id, workshop, room, capacity FROM workshopDetails ORDER BY id ASC",
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({
          success: false,
          message: "Failed to fetch workshops."
        });
      }
      return res.status(200).json({
        success: true,
        workshops: rows
      });
    }
  );
});

// Register / reserve a seat in a workshop (race-safe with atomic conditional update)
app.post("/registerWorkshop", (req, res) => {
  const { workshopId, id, username } = req.body || {};
  const targetWorkshopId = Number(workshopId ?? id);
  const activeUser = username ? String(username).trim() : null;

  if (!targetWorkshopId || Number.isNaN(targetWorkshopId)) {
    return res.status(400).json({
      success: false,
      message: "Valid workshopId is required."
    });
  }

  if (!activeUser) {
    return res.status(401).json({
      success: false,
      message: "You must be logged in to reserve a seat."
    });
  }

  db.serialize(() => {
    db.run("BEGIN IMMEDIATE TRANSACTION", (beginErr) => {
      if (beginErr) {
        return res.status(500).json({
          success: false,
          message: "Could not start reservation transaction."
        });
      }

      db.get(
        "SELECT id, workshop, room, capacity FROM workshopDetails WHERE id = ?",
        [targetWorkshopId],
        (selectErr, workshopRow) => {
          if (selectErr) {
            db.run("ROLLBACK");
            return res.status(500).json({
              success: false,
              message: "Error checking workshop availability."
            });
          }

          if (!workshopRow) {
            db.run("ROLLBACK");
            return res.status(404).json({
              success: false,
              message: "Workshop not found."
            });
          }

          if (workshopRow.capacity <= 0) {
            db.run("ROLLBACK");
            return res.status(409).json({
              success: false,
              message: "Sorry, this workshop is now full (0 seats left).",
              workshop: workshopRow
            });
          }

          db.run(
            "UPDATE workshopDetails SET capacity = capacity - 1 WHERE id = ? AND capacity > 0",
            [targetWorkshopId],
            function (updateErr) {
              if (updateErr || this.changes === 0) {
                db.run("ROLLBACK");
                return res.status(409).json({
                  success: false,
                  message: "Seat could not be reserved because no seats remained."
                });
              }

              db.run(
                "UPDATE users SET workshop_id = ?, workshop_name = ? WHERE username = ?",
                [workshopRow.id, workshopRow.workshop, activeUser],
                (userUpdateErr) => {
                  if (userUpdateErr) {
                    db.run("ROLLBACK");
                    return res.status(500).json({
                      success: false,
                      message: "Failed to update user workshop registration."
                    });
                  }

                  db.run(
                    "INSERT INTO seatReservations (workshop_id, workshop_name, username) VALUES (?, ?, ?)",
                    [workshopRow.id, workshopRow.workshop, activeUser],
                    (resInsertErr) => {
                      if (resInsertErr) {
                        db.run("ROLLBACK");
                        return res.status(500).json({
                          success: false,
                          message: "Failed to record seat reservation."
                        });
                      }

                      db.get(
                        "SELECT id, workshop, room, capacity FROM workshopDetails WHERE id = ?",
                        [targetWorkshopId],
                        (finalErr, updatedWorkshop) => {
                          if (finalErr) {
                            db.run("ROLLBACK");
                            return res.status(500).json({
                              success: false,
                              message: "Failed to fetch updated workshop capacity."
                            });
                          }

                          db.run("COMMIT", (commitErr) => {
                            if (commitErr) {
                              return res.status(500).json({
                                success: false,
                                message: "Failed to commit seat reservation."
                              });
                            }

                            return res.status(200).json({
                              success: true,
                              message: `Seat reserved for ${activeUser} in ${updatedWorkshop.workshop}!`,
                              workshop: updatedWorkshop
                            });
                          });
                        }
                      );
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  });
});

// Get reserved seats and workshop details for admin / inspection
app.get(["/workshopDetails", "/workshop%20details"], (req, res) => {
  const query = `
    SELECT
      w.id AS workshop_id,
      w.workshop AS workshop_name,
      w.room AS room,
      w.capacity AS remaining_capacity,
      COUNT(r.id) AS seats_taken,
      GROUP_CONCAT(r.username, ', ') AS reserved_by,
      GROUP_CONCAT(u.workshop_name, ', ') AS user_table_workshop
    FROM workshopDetails w
    LEFT JOIN seatReservations r ON w.id = r.workshop_id
    LEFT JOIN users u ON r.username = u.username
    GROUP BY w.id, w.workshop, w.room, w.capacity
    ORDER BY w.id ASC
  `;

  db.all(query, [], (err, summaryRows) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: "Failed to load workshop details."
      });
    }

    db.all(
      `
      SELECT
        r.id AS reservation_id,
        r.workshop_id,
        r.workshop_name,
        w.room,
        r.username,
        r.reserved_at,
        u.workshop_name AS registered_workshop_in_users
      FROM seatReservations r
      JOIN workshopDetails w ON r.workshop_id = w.id
      LEFT JOIN users u ON r.username = u.username
      ORDER BY r.id ASC
      `,
      [],
      (resErr, reservationRows) => {
        if (resErr) {
          return res.status(500).json({
            success: false,
            message: "Failed to load seat reservations."
          });
        }

        return res.status(200).json({
          success: true,
          workshops: summaryRows,
          reservations: reservationRows
        });
      }
    );
  });
});

app.listen(PORT, () => {
  console.log(`Workshop booking server running at http://localhost:${PORT}`);
});
