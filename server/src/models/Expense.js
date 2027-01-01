const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    expenseName: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (amount) => amount > 0,
        message: "Amount must be greater than 0",
      },
    },
    category: {
      type: String,
      required: true,
      enum: [
        "Raw Materials",
        "Electricity and Utilities",
        "Employee Expenses",
        "Transportation and Logistics",
        "Machinery Maintenance",
        "Packaging",
        "Miscellaneous",
      ],
    },
    date: {
      type: Date,
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Expense", expenseSchema);
