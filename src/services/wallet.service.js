const mongoose = require("mongoose");
const Wallet = require("../models/wallet.model");
const Transaction = require("../models/transaction.model");

const transferMoney = async ({
  fromUserId,
  toUserId,
  amount,
  idempotencyKey,
}) => {
  // 1. Validate amount
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  // 2. Validate user IDs
  if (
    !mongoose.isValidObjectId(fromUserId) ||
    !mongoose.isValidObjectId(toUserId)
  ) {
    throw new Error("Invalid user ID");
  }

  if (fromUserId === toUserId) {
    throw new Error("Cannot transfer money to yourself");
  }

  if (!idempotencyKey) {
    throw new Error("Idempotency key is required");
  }

  // 3. Check existing transaction
  const existingTransaction = await Transaction.findOne({
    idempotencyKey,
  });

  if (existingTransaction) {
    return {
      success: existingTransaction.status === "success",
      message: "This request has already been processed",
      transaction: existingTransaction,
    };
  }

  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      // 4. Check idempotency key again inside transaction
      const existing = await Transaction.findOne({
        idempotencyKey,
      }).session(session);

      if (existing) {
        result = {
          success: existing.status === "success",
          message: "This request has already been processed",
          transaction: existing,
        };
        return;
      }

      // 5. Check sender wallet
      const senderWallet = await Wallet.findOne({
        userId: fromUserId,
      }).session(session);

      if (!senderWallet) {
        throw new Error("Sender wallet not found");
      }

      // 6. Check receiver wallet
      const receiverWallet = await Wallet.findOne({
        userId: toUserId,
      }).session(session);

      if (!receiverWallet) {
        throw new Error("Receiver wallet not found");
      }

      // 7. Debit sender atomically
      const updatedSender = await Wallet.findOneAndUpdate(
        {
          userId: fromUserId,
          balance: { $gte: amount },
        },
        {
          $inc: { balance: -amount },
        },
        {
          new: true,
          session,
        }
      );

      // 8. Insufficient balance
      if (!updatedSender) {
        const [failedTransaction] = await Transaction.create(
          [
            {
              from: fromUserId,
              to: toUserId,
              amount,
              status: "failed",
              idempotencyKey,
            },
          ],
          { session }
        );

        result = {
          success: false,
          message: "Insufficient balance",
          transaction: failedTransaction,
        };

        return;
      }

      // 9. Credit receiver
      await Wallet.findOneAndUpdate(
        { userId: toUserId },
        {
          $inc: { balance: amount },
        },
        {
          new: true,
          session,
        }
      );

      // 10. Save successful transaction
      const [transaction] = await Transaction.create(
        [
          {
            from: fromUserId,
            to: toUserId,
            amount,
            status: "success",
            idempotencyKey,
          },
        ],
        { session }
      );

      result = {
        success: true,
        message: "Money transferred successfully",
        transaction,
      };
    });

    return result;
  } catch (error) {
    // Handle duplicate idempotency key
    if (error.code === 11000) {
      const existing = await Transaction.findOne({
        idempotencyKey,
      });

      if (existing) {
        return {
          success: existing.status === "success",
          message: "This request has already been processed",
          transaction: existing,
        };
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

module.exports = { transferMoney };