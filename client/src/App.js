import './App.css';
import {BrowserRouter as Router, Routes, Route} from 'react-router-dom';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import Navbar from './components/navegacion/Navbar';
import Principal from './components/paginas/Principal';
import Ot from './components/paginas/Ot';
import Equipo from './components/paginas/Equipo';
import ListadoMaterial from './components/paginas/ListadoMaterial';
import Compras from './components/paginas/Compras';

function App() {

  return(
    <div className="App">
      <Router>
        <Navbar/>
        <Routes>
          <Route path='/' element={<Principal/>}/>
          <Route path='/ot' element={<Ot/>}/>
          <Route path='/equipos' element={<Equipo/>}/>
          <Route path='/equipos/:id_ot' element={<Equipo/>}/>
          <Route path='/listado' element={<ListadoMaterial/>}/>
          <Route path="/listado/:id_ot/:id_equipo" element={<ListadoMaterial/>} />
          <Route path="/compras" element={<Compras />} />
        </Routes>
      </Router>
    </div>  
  )

}  
export default App;
