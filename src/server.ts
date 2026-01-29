import connectDB from "./config/mongodb.config";
import app from "./app";
import { PORT } from "./config/env.config";

connectDB();

const port = PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${port}`);
});
