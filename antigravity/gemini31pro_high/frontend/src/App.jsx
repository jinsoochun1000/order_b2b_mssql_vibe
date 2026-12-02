import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import OrderList from './pages/OrderList';
import OrderForm from './pages/OrderForm';
import Navbar from './components/Navbar';
import './index.css';

const PrivateRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    return token ? children : <Navigate to="/login" />;
};

function App() {
    return (
        <Router>
            <div className="app-container">
                <Navbar />
                <main className="main-content">
                    <Routes>
                        <Route path="/login" element={<Login />} />
                        <Route path="/orders" element={<PrivateRoute><OrderList /></PrivateRoute>} />
                        <Route path="/orders/new" element={<PrivateRoute><OrderForm /></PrivateRoute>} />
                        <Route path="/orders/edit/:ordNo" element={<PrivateRoute><OrderForm /></PrivateRoute>} />
                        <Route path="*" element={<Navigate to="/orders" />} />
                    </Routes>
                </main>
            </div>
        </Router>
    );
}

export default App;
