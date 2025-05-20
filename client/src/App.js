import './App.css';
import {BrowserRouter as Router, Routes, Route} from 'react-router-dom';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import Navbar from './components/navegacion/Navbar';
import Principal from './components/paginas/Principal';
import Ot from './components/paginas/Ot';

function App() {

  return(
    <div className="App">
      <Router>
        <Navbar/>
        <Routes>
          <Route path='/' element={<Principal/>}/>
          <Route path='/ot' element={<Ot/>}/>
        </Routes>
      </Router>
    </div>  
  )

}  
export default App;
