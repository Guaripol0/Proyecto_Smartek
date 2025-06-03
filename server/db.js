const { Pool } = require("pg");

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "Smartek",
  password: "estebaan12",
  port: 5432
});

module.exports = pool;
