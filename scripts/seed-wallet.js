require("dotenv").config();

const mongoose = require("mongoose");
const Wallet = require("../src/models/wallet.model");

const seedWallet = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB Connected");

    // Sender User ID
    const userId = "6b1f83dff590db8591abe96b";

    const wallet = await Wallet.findOneAndUpdate(
      { userId },
      { $set: { balance: 1000 } },
      { new: true },
    );

    if (!wallet) {
      throw new Error("Sender wallet not found");
    }

    console.log("Test balance added successfully");
    console.log("Wallet:", wallet);
  } catch (error) {
    console.error("Seed failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

seedWallet();
