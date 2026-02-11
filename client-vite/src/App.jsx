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

  return (
    <>
      {!esLogin && <Navbar />}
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