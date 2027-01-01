
require("dotenv").config();

const app = require("./app");
const connectToDatabase = require("./config/db");

const port = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectToDatabase();

    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();