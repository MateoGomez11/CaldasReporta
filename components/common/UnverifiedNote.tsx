// Aviso compacto de "nombre no verificado": un ícono pequeño de info junto al nombre
// que, al pasar el mouse o recibir foco (tap en móvil), muestra el texto completo en un
// tooltip. Reemplaza la frase siempre visible para quitarle protagonismo SIN ocultarla
// (sigue siendo perceptible: el ícono es visible y la explicación accesible), de modo
// que nunca se sugiere una identidad verificada. Se usa en lista, detalle e hilo.

export const UNVERIFIED_TIP = "Este nombre no está verificado";

export function UnverifiedNote() {
  return (
    <span
      className="unverified-note"
      tabIndex={0}
      role="img"
      aria-label={UNVERIFIED_TIP}
    >
      <span className="unverified-note-icon" aria-hidden="true">
        i
      </span>
      <span className="unverified-note-tip" role="tooltip">
        {UNVERIFIED_TIP}
      </span>
    </span>
  );
}
