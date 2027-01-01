
const cors = require("cors");
const express = require("express");
const expenseRoutes = require("./routes/expenseRoutes");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/expenses", expenseRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Smart Industry Expense Tracker API is running",
  });
});

module.exports = app;