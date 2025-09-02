// src/context/api.js
import axios from "axios";

const fromEnv = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const baseURL = fromEnv || "http://localhost:3001";

export const api = axios.create({ baseURL });

const getToken = () =>
  localStorage.getItem("token") || sessionStorage.getItem("token") || null;

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  else delete config.headers.Authorization;
  return config;
});

