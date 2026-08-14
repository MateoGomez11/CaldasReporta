"use client";

// Buscador de texto libre del panel (US2, T027). Componente controlado simple; el
// debounce y las consultas los gestiona PanelScreen. es-CO, operable a 360px.
interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="search-bar">
      <label htmlFor="panel-search" className="sr-only">
        Buscar reportes
      </label>
      <input
        id="panel-search"
        type="search"
        inputMode="search"
        placeholder="Buscar por descripción o autor…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Buscar reportes"
      />
    </div>
  );
}
