import dotenv from "dotenv";

dotenv.config();

export const {
    PORT,
    MONGO_URI,
    NODE_ENV,
    SOURCE_API_BASE_URL,
    TARGET_API_BASE_URL,
    SOURCE_ACCESS_TOKEN,
    TARGET_ACCESS_TOKEN,
} = process.env;