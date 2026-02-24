import { Routes, Route } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import RutaPublica from './components/RutaPublica';
import RutaProtegida from './components/RutaProtegida';
import Navbar from './components/navegacion/Navbar';
import Principal from './components/paginas/Principal';
import Proyectos from './components/paginas/Proyectos';  
import ListadoMaterial from './components/paginas/ListadoMaterial';
import Compras from './components/paginas/Compras';
import Login from './components/paginas/Login';
import Cuentas from './components/paginas/Cuentas';
import FeatureGate from './components/common/FeatureGate';
import Dashboard from './components/dashboard/Dashboard';
import { useVersionCheck } from './hooks/useVersionCheck';

function App() {
  return (
    <div className="App">
      <AppContent />
    </div>
  );
}

function AppContent() {
  const location = useLocation();
  const esLogin = location.pathname === "/";
  const comprasEnabled =
    String(import.meta.env.VITE_FEATURE_COMPRAS || '')
      .trim()
      .toLowerCase() === 'on';

  const { nuevaVersion, recargarAhora } = useVersionCheck(60000);

  return (
    <>
      {!esLogin && <Navbar />}

      {nuevaVersion && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 9999,
            backgroundColor: '#1a1a2e',
            color: '#fff',
            borderRadius: '10px',
            padding: '14px 18px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            minWidth: '320px',
            fontSize: '0.875rem',
            animation: 'fadeInUp 0.3s ease'
          }}
        >
          <span style={{ fontSize: '1.3rem' }}>🔄</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, marginBottom: '2px' }}>Nueva versión disponible</div>
            <div style={{ opacity: 0.75, fontSize: '0.8rem' }}>
              Recargando en unos segundos…
            </div>
          </div>
          <button
            onClick={recargarAhora}
            style={{
              backgroundColor: '#4f8ef7',
              border: 'none',
              borderRadius: '6px',
              color: '#fff',
              padding: '6px 12px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.8rem',
              whiteSpace: 'nowrap'
            }}
          >
            Recargar ya
          </button>
        </div>
      )}

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <Routes>
        <Route element={<RutaPublica />}>
          <Route path="/" element={<Login />} />
        </Route>
        <Route element={<RutaProtegida />}>
          <Route path="/dashboard" element={<Principal />} />
          <Route path="/proyectos" element={<Proyectos />} />
          <Route path="/listado" element={<ListadoMaterial />} />
          <Route path="/listado/:id_ot/:id_equipo" element={<ListadoMaterial />} />
          <Route path="/compras" element={
            <FeatureGate enabled={comprasEnabled}>
              <Compras />
            </FeatureGate>
          } />
          <Route path="/cuentas" element={<Cuentas />} />
          <Route path="/reportes" element={<Dashboard/>}/>
        </Route>
      </Routes>
    </>
  );
}

export default App;