require("dotenv").config();
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const admin = require("firebase-admin");

const app = express();
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// Paystack verification route
app.post("/verify-payment", async (req, res) => {
  const { reference, userId, plan } = req.body;

  try {
    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    if (response.data.data.status === "success") {
      let duration;

      if (plan === "monthly") {
        duration = 30;
      } else if (plan === "yearly") {
        duration = 365;
      } else {
        return res.status(400).json({ error: "Invalid plan" });
      }

      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + duration);

      await db.collection("users").doc(userId).set(
        {
          plan,
          expiresAt: expiryDate,
        },
        { merge: true }
      );

      return res.json({ success: true });
    } else {
      return res.status(400).json({ error: "Payment not successful" });
    }
  } catch (error) {
    return res.status(500).json({ error: "Verification failed" });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server running...");
});
