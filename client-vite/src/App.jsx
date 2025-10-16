import {Routes, Route} from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import RutaPublica from './components/RutaPublica';
import RutaProtegida from './components/RutaProtegida';
import Navbar from './components/navegacion/Navbar';
import Principal from './components/paginas/Principal';
import Ot from './components/paginas/Ot';
import Equipo from './components/paginas/Equipo';
import ListadoMaterial from './components/paginas/ListadoMaterial';
import Compras from './components/paginas/Compras';
import Login from './components/paginas/Login';
import Cuentas from './components/paginas/Cuentas';
import FeatureGate from './components/common/FeatureGate';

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
  console.log('VITE_FEATURE_COMPRAS=', import.meta.env.VITE_FEATURE_COMPRAS);

  return (
    <>
      {!esLogin && <Navbar />}
      <Routes>
        <Route element={<RutaPublica />}>
          <Route path="/" element={<Login />} />
        </Route>
        <Route element={<RutaProtegida />}>
          <Route path="/dashboard" element={<Principal />} />
          <Route path="/ot" element={<Ot />} />
          <Route path="/equipos" element={<Equipo />} />
          <Route path="/equipos/:id_ot" element={<Equipo />} />
          <Route path="/listado" element={<ListadoMaterial />} />
          <Route path="/listado/:id_ot/:id_equipo" element={<ListadoMaterial />} />
          <Route path="/compras" element={
            <FeatureGate enabled={comprasEnabled}>
              <Compras />
            </FeatureGate>
          } 
          />
          <Route path="/cuentas" element={<Cuentas />} />
        </Route>
      </Routes>
    </>
  );
}
 
export default App;
