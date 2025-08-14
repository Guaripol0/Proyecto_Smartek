import { Pool } from "pg";
import "dotenv/config";


const isProd = process.env.NODE_ENV === "production";
const connectionString = process.env.DATABASE_URL;

const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: process.env.PGSSLMODE === "require" || isProd ? { rejectUnauthorized: false } : false,
    })
  : new Pool({
      user: process.env.PGUSER || "postgres",
      host: process.env.PGHOST || "localhost",
      database: process.env.PGDATABASE || "Smartek",
      password: process.env.PGPASSWORD || "password-local",
      port: Number(process.env.PGPORT) || 5432,
    });

export default pool;
