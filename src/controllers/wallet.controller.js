const { transferMoney } = require("../services/wallet.service");

const createTransfer = async (req, res) => {
  try {
    const { toUserId, amount } = req.body;

    // Sender ID will come from authentication middleware
    const fromUserId = req.user._id;

    // Get idempotency key from request header
    const idempotencyKey = req.headers["idempotency-key"];

    const result = await transferMoney({
      fromUserId,
      toUserId,
      amount,
      idempotencyKey,
    });

    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = { createTransfer };