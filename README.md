# Proyecto_Smartek
 
En este proyecto se realiza una plataforma de control de operaciones y compras con autenticación JWT por roles.

Herramientas

Frontend: React 18, Vite, Axios, Bootsrap
Backend: Node.js + Express, PostgreSQL, JWT
Auth: Context API + interceptor JWT

Requisitos: Node 18>, PostgreSQL, Node.js LTS(>=18) y npm

Instalación: 

git clone 
abrir 2 terminales:
1) 
cd client-vite
npm install
crear .env en client-vite con VITE_API_URL=<URL_BACKEND>
npm run dev (iniciar frontend)

2) 
cd server
npm install
crear .env en server con 
JWT_SECRET=<clavesecreta>
PASSWORD_PEPPER=<pepper-unico>
PGUSER=<postgres_user>
PGPASSWORD=<postgres_pass>
PGHOST=<postgres_host>
PGDATABASE=<postgres_db>
PGPORT=<postgres_port>
node index.js (iniciar backend)
