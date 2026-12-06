import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Protected from './components/Protected';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Track from './pages/Track';
import NewBooking from './pages/NewBooking';
import MyBookings from './pages/MyBookings';
import BookingDetail from './pages/BookingDetail';
import Receipt from './pages/Receipt';
import Wallet from './pages/Wallet';
import Notifications from './pages/Notifications';
import ProviderDashboard from './pages/ProviderDashboard';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="track/:tn" element={<Track />} />

        <Route element={<Protected roles={['customer']} />}>
          <Route path="book" element={<NewBooking />} />
          <Route path="bookings" element={<MyBookings />} />
          <Route path="wallet" element={<Wallet />} />
        </Route>
        <Route element={<Protected roles={['customer', 'provider', 'admin']} />}>
          <Route path="bookings/:id" element={<BookingDetail />} />
          <Route path="receipt/:id" element={<Receipt />} />
          <Route path="notifications" element={<Notifications />} />
        </Route>
        <Route element={<Protected roles={['provider']} />}>
          <Route path="provider" element={<ProviderDashboard />} />
        </Route>
        <Route element={<Protected roles={['admin']} />}>
          <Route path="admin" element={<AdminDashboard />} />
        </Route>
        <Route path="*" element={<p className="py-20 text-center text-slate-500">Page not found</p>} />
      </Route>
    </Routes>
  );
}
