import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout';
import PreferencesBootstrap from './components/PreferencesBootstrap';
import RoutePage from './components/RoutePage';
import './i18n';
import './App.css';
import './components.css';
import './pages.css';
import './article.css';

// 站点部署在 /MyBlog/ 子路径下，BrowserRouter 需与 vite base 保持一致
const ROUTER_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<RoutePage name="home" />} />
        <Route path="/articles" element={<RoutePage name="articles" />} />
        <Route path="/articles/:id" element={<RoutePage name="article" />} />
        <Route path="/academic" element={<RoutePage name="academic" />} />
        <Route path="/projects" element={<RoutePage name="projects" />} />
        <Route path="/resume" element={<RoutePage name="resume" />} />
        <Route path="/admin" element={<RoutePage name="admin" />} />
      </Routes>
    </Layout>
  );
}

function App() {
  return (
    <ThemeProvider>
      <Router basename={ROUTER_BASE}>
        <PreferencesBootstrap />
        <AppRoutes />
      </Router>
    </ThemeProvider>
  );
}

export default App;