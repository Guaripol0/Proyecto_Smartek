import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:3001",
});

const getToken = () =>
  localStorage.getItem("token") || sessionStorage.getItem("token") || null;

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});
