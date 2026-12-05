import { useOutletContext } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import { EstadoVacio } from '../../components/ui';

// "Mi rutina" (GA-19). La rutina la arma administración y se la asigna al alumno;
// acá el alumno solo la lee, con el día de hoy destacado.
export default function MiRutinaPage() {
    const { perfil } = useOutletContext();

    if (!perfil.tieneRutina) {
        return (
            <EstadoVacio
                icono={ListChecks}
                titulo="Todavía no tenés una rutina asignada"
                descripcion="Pedile al profe que te armen la rutina y la vas a ver acá, con los ejercicios de cada día."
            />
        );
    }

    return null;
}
