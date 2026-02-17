import axios from "axios";

const fromEnv = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const baseURL = fromEnv || "/api";

export const api = axios.create({ baseURL });

const getToken = () =>
  localStorage.getItem("token") || sessionStorage.getItem("token") || null;

const limpiarTokenYRedirigir = () => {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
  if(window.location.pathname !== "/"){
    window.location.href = "/";
  }
};

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  else delete config.headers.Authorization;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    if (status === 401 || status === 403){
      const mensaje = error.response?.data?.error || "";

      const esErrorDeLogin = error.config?.url?.includes("auth/login");

      if(!esErrorDeLogin){
        console.warn("Sesión expirada o token inválido, redirigiendo al login...");
        limpiarTokenYRedirigir();
      }
    }

    return Promise.reject(error);
  }
);

