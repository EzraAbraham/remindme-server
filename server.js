const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const cron = require("node-cron");

const app = express();
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert({
    type: "service_account",
    project_id: "zenchat-12ee3",
    private_key_id: "1f5a8da9360cae8f5a5d4d00f6b51729aabaaab7",
    private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCvDiLuQggbbO7h\n3cnvmCw3QbKvdwgyegMlQ8yGyZtB9PWFgOFKVB/5pqf+b8zUKpXf8K7bM3ehLg5I\nOOIn5/epU1WAgppFh3MnAOm0B5zXYu5iqsjjLlU3oeifK6Z0145IVh1GF7sIxJ1g\nZ3sacZBt+UnxhipknJvCGrcMovsx+AQqadhZogW6bGliag90aZehjC1Tf6KZXOLi\n1SRZBWuIwyjthDkeutVsLWONym4iGn28Yn7kfDA72JP0jGRmmp1dtu/kbdhhPfZw\nigyGLPuDA7xyto+oozcOEDCwVBs0xWPKVxc0icL+p55Mo37q+lmvD+DHnYvvAcJ1\nqIkKeOShAgMBAAECggEABE8jhnxrISuzDK3OOv7itcCBAsc6FS4CNlBfMEE1uG+s\nfIsR4KfF+roCwCVl5CIhOtg8oao4a2gME3SNAqD37Hvf6rAsVoJRUBg6aINYdcfa\naOTd2ZPKJrquVH65U/57YuX1xgQvBzX5zsX1Vo8NmFtu2cps8DmXrvVD5MR9TPtM\nv74K4Kf2QUOKv+U304a650QIzLQvt90kYBwKWqN3IjDMpITg+F17GkmEXM2veQvs\nOxoOIODHsTs5uyh3FfBC+kiUKiQq3v65ZZG9qEyC1FQ7A3xPHPn/H7kmLOHKAHrA\nn940bgsX1R66QnL5g/UFCQWKL6jYjVfw+fTh3BIO3QKBgQDl8Tn/Qd0MaCDSyEne\nIP3BZrtDMsAwEZs6//r1eJFv9rcbmh9wGapXVeRlUFqxjrM/qLSbPjTQ4eWtQabM\nhnRhrJbOaagABdnbOS044xc3J+963cpwZXczf6HNO1m6ZkU0fr6814fpsUTV6QS2\nyHu6mJo0Bheekm5B6iJiQb39BQKBgQDC5JnKnvSiKsZotkwxXc5kVWfk0FYDUrzl\nnVx4UecGxdQ4mLJD7EcLwEIlWElUmYd9tL1dQNBOpdp4MUx2XlQvn+Yt0nkyqcRJ\ngYbDXY3K4ySL5Esenztj9nxedBI9N+g5/MuFhrLDfSQKpvH6fRlDFUHzLkwXnxEN\nHgN2kie77QKBgQCcdHYx6G6vcmpjAUTBj1EZtvzTzERYcKJekq3/N/o9ZHFSppud\netkcc6TkCriq952fQvsgZkMpnYrZSEJmB1ZI31X9PIbC/TguocjTXDD/pnyb7S1B\nLMjekYlWS3vSCKQuA89kToJ7z9I2ekZq2B7X592EaGDJ1HiRAO5ETNcowQKBgGLw\nFjrMkzg4Kt1BnlB5ZKt+x+1a7i9ls0uFpUnXmkbP6zqIGgdtTWvjwDChLyjpf+UK\n+g77NkSW4d+ed0in/mjm7b1ZWfmkQWdnf/hx5+eVhBoYXSJAh6/pk52HozK8zQGT\nGebBSMMBJmjZ84HMPCTYB9DiMfLT554XHH73F4DJAoGASCh0mROOEF+9kDHxkMBm\ninah5USqx1AhYNUwQ783dEHBYB2nDblHFxrpoP5K3h0ApHNljlj0FO/O7Q9EI16y\nmgrqEHn1HGXMRnBoIShr7G4NXqbnLLFj1t4oBKt27/kMOQ6fNC2FU2hJwpqcJwgj\n+7hIPM9lLPOn9caHNr1wQk4=\n-----END PRIVATE KEY-----\n",
    client_email: "firebase-adminsdk-fbsvc@zenchat-12ee3.iam.gserviceaccount.com",
    client_id: "105878680883154826078",
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
  }),
});

const messaging = admin.messaging();

// In-memory store for scheduled reminders
// { id, fcmToken, title, note, datetime }
let scheduledReminders = [];

// ── Routes ────────────────────────────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "RemindMe server running", reminders: scheduledReminders.length });
});

// Register FCM token for a user
app.post("/register", (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Token required" });
  res.json({ success: true });
});

// Schedule a reminder
app.post("/schedule", (req, res) => {
  const { id, fcmToken, title, note, datetime, repeat } = req.body;
  if (!fcmToken || !title || !datetime) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // Remove existing reminder with same id
  scheduledReminders = scheduledReminders.filter(r => r.id !== id);

  scheduledReminders.push({ id, fcmToken, title, note, datetime, repeat });
  console.log(`Scheduled: "${title}" at ${datetime}`);
  res.json({ success: true, id });
});

// Cancel a reminder
app.delete("/schedule/:id", (req, res) => {
  scheduledReminders = scheduledReminders.filter(r => r.id !== req.params.id);
  res.json({ success: true });
});

// Schedule all reminders for a user
app.post("/schedule-all", (req, res) => {
  const { fcmToken, reminders } = req.body;
  if (!fcmToken || !reminders) return res.status(400).json({ error: "Missing fields" });

  // Remove all reminders for this token
  scheduledReminders = scheduledReminders.filter(r => r.fcmToken !== fcmToken);

  reminders.forEach(r => {
    if (!r.done) {
      scheduledReminders.push({ ...r, fcmToken });
    }
  });

  console.log(`Scheduled ${reminders.length} reminders for token`);
  res.json({ success: true, count: reminders.length });
});

// ── Cron job - check every minute ────────────────────────────────────────────
cron.schedule("* * * * *", async () => {
  const now = new Date();
  const due = scheduledReminders.filter(r => {
    const fireAt = new Date(r.datetime);
    return fireAt <= now && fireAt > new Date(now - 60000);
  });

  for (const reminder of due) {
    try {
      await messaging.send({
        token: reminder.fcmToken,
        notification: {
          title: `⏰ ${reminder.title}`,
          body: reminder.note || `Time for: ${reminder.title}`,
        },
        android: {
          priority: "high",
          notification: {
            sound: "default",
            channelId: "reminders",
            priority: "max",
            vibrateTimingsMillis: [0, 200, 100, 200],
          },
        },
        webpush: {
          notification: {
            icon: "https://zenchat-12ee3.web.app/icons/icon-192.png",
            badge: "https://zenchat-12ee3.web.app/icons/icon-96.png",
            requireInteraction: true,
            vibrate: [200, 100, 200],
          },
          fcmOptions: {
            link: "https://zenchat-12ee3.web.app",
          },
        },
      });
      console.log(`Sent notification: "${reminder.title}"`);

      // Remove one-time reminders after firing
      if (!reminder.repeat || reminder.repeat === "none") {
        scheduledReminders = scheduledReminders.filter(r => r.id !== reminder.id);
      }
    } catch (err) {
      console.error(`Failed to send "${reminder.title}":`, err.message);
      // Remove invalid tokens
      if (err.code === "messaging/registration-token-not-registered") {
        scheduledReminders = scheduledReminders.filter(r => r.fcmToken !== reminder.fcmToken);
      }
    }
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`RemindMe server running on port ${PORT}`));
