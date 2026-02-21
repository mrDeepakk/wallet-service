import dotenv from "dotenv";

dotenv.config();

const required = (key: string): string => {
    const value = process.env[key];
    if (!value) throw new Error(`Missing required environment variable: ${key}`);
    return value;
};

export const env = {
    PORT: process.env.PORT || "5000",
    DATABASE_URL: required("DATABASE_URL"),
    API_KEY: process.env.API_KEY || "",
};
