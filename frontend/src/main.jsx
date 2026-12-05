import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { DatosProvider } from './context/DatosContext';
import { AvisosProvider } from './context/AvisosContext';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import RutaProtegida from './components/RutaProtegida';
import InicioPage from './pages/InicioPage';
import LayoutAlumno from './components/LayoutAlumno';
import MiCarnetPage from './pages/alumno/MiCarnetPage';
import MiRutinaPage from './pages/alumno/MiRutinaPage';
import MisAsistenciasPage from './pages/alumno/MisAsistenciasPage';
import PanelPage from './pages/PanelPage';
import AlumnosPage from './pages/AlumnosPage';
import IngresosPage from './pages/IngresosPage';
import PagosPage from './pages/PagosPage';
import PersonalPage from './pages/PersonalPage';
import PlanesPage from './pages/PlanesPage';
import ClasesPage from './pages/ClasesPage';
import RutinasPage from './pages/RutinasPage';
import { Cargando, EstadoVacio } from './components/ui';
import './index.css';

// Los gráficos pesan bastante: se descargan solo al abrir Estadísticas
const EstadisticasPage = lazy(() => import('./pages/EstadisticasPage'));

function NoEncontrada() {
    return (
        <EstadoVacio titulo="Página no encontrada" descripcion="La dirección no existe.">
            <Link to="/" className="font-semibold text-slate-900 underline">
                Volver al panel
            </Link>
        </EstadoVacio>
    );
}

// Orden de los Providers: AuthProvider usa los avisos, por eso va adentro de AvisosProvider.
// DatosProvider va DENTRO de la parte protegida: solo carga datos y abre el socket
// cuando hay sesión, y al cerrarla se desmonta (y corta el socket).
createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <AvisosProvider>
                <AuthProvider>
                    <Routes>
                        {/* Pública: propuesta de valor + los dos logins (personal y alumno) */}
                        <Route path="/ingresar" element={<InicioPage />} />

                        {/* La sección del alumno (GA-18). No usa DatosProvider: ese context trae
                            todos los alumnos y los pagos del gimnasio, que un alumno no puede ver.
                            Cada pantalla de acá pide solo lo suyo a /api/mi/* */}
                        <Route
                            element={
                                <RutaProtegida para="alumno">
                                    <LayoutAlumno />
                                </RutaProtegida>
                            }
                        >
                            <Route path="/mi" element={<MiCarnetPage />} />
                            <Route path="/mi/rutina" element={<MiRutinaPage />} />
                            <Route path="/mi/asistencias" element={<MisAsistenciasPage />} />
                        </Route>

                        {/* Todo lo demás es del personal y exige sesión */}
                        <Route
                            element={
                                <RutaProtegida>
                                    <DatosProvider>
                                        <Layout />
                                    </DatosProvider>
                                </RutaProtegida>
                            }
                        >
                            <Route path="/" element={<PanelPage />} />
                            <Route path="/ingresos" element={<IngresosPage />} />
                            <Route path="/alumnos" element={<AlumnosPage />} />
                            <Route path="/pagos" element={<PagosPage />} />
                            <Route
                                path="/estadisticas"
                                element={
                                    <RutaProtegida permiso="estadisticas">
                                        <Suspense fallback={<Cargando />}>
                                            <EstadisticasPage />
                                        </Suspense>
                                    </RutaProtegida>
                                }
                            />
                            {/* Ajustes: dos pestañas, cada una con su ruta */}
                            <Route
                                path="/planes"
                                element={
                                    <RutaProtegida permiso="planes">
                                        <PlanesPage />
                                    </RutaProtegida>
                                }
                            />
                            {/* Las clases las ve cualquier rol (recepción necesita los turnos);
                                crear y editar sigue siendo solo de administración, en la propia pantalla */}
                            <Route path="/clases" element={<ClasesPage />} />
                            {/* Rutinas (GA-19): tercera pestaña de Ajustes. Va acá y no como sección
                                propia del menú porque la barra del celular ya llega a 7 ítems */}
                            <Route
                                path="/rutinas"
                                element={
                                    <RutaProtegida permiso="rutinas">
                                        <RutinasPage />
                                    </RutaProtegida>
                                }
                            />
                            <Route
                                path="/personal"
                                element={
                                    <RutaProtegida permiso="personal">
                                        <PersonalPage />
                                    </RutaProtegida>
                                }
                            />
                            <Route path="*" element={<NoEncontrada />} />
                        </Route>
                    </Routes>
                </AuthProvider>
            </AvisosProvider>
        </BrowserRouter>
    </StrictMode>
);
