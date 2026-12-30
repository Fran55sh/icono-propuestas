"use client";

import { useEffect, useRef, useState } from "react";
import equipment from "@/lib/equipment.json";
import images from "@/lib/equipment-photos.json";
import { company } from "@/lib/content";
import { Arrow } from "./navigation";
import styles from "./equipment-catalog.module.css";

type Equipment = (typeof equipment)[number];
type Photo = (typeof images)["1"][number];
const photos: Record<number, Photo[]> = images;
const categories = [...new Set(equipment.map(item => item.category))];
const number = (id: number) => String(id).padStart(2, "0");
const imageUrl = (photo: Photo, small = false) =>
  "/images/equipos/" + photo.name + (small && photo.thumb ? "-sm" : "") + ".webp";

function normalize(value: string) {
  return value.toLocaleLowerCase("es-AR").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function matches(item: Equipment, query: string) {
  if (!query) return true;
  if (/^(?:#|n[º°]?\s*|[ií]tem\s*)?\d{1,2}$/i.test(query)) {
    return item.id === Number(query.replace(/\D/g, ""));
  }
  const content = normalize(item.kind + " " + item.model + " " + item.category);
  return query.split(/\s+/).every(word => content.includes(normalize(word)));
}

function Gallery({ pictures }: { pictures: Photo[] }) {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const current = pictures[index];
  const multiple = pictures.length > 1;
  const start = useRef<number | null>(null);
  const advance = (step: number) => setIndex(i => (i + step + pictures.length) % pictures.length);

  return <div className={styles.gallery} data-expanded={expanded}
    onKeyDown={event => {
      if (event.key === "ArrowRight") advance(1);
      if (event.key === "ArrowLeft") advance(-1);
      if (event.key === "Escape" && expanded) {
        event.preventDefault();
        setExpanded(false);
      }
    }}>
    <button className={styles.stage} type="button" aria-label={expanded ? "Reducir foto" : "Ampliar foto"}
      aria-pressed={expanded} onClick={() => setExpanded(!expanded)}
      onTouchStart={e => { start.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (start.current !== null) {
          const delta = e.changedTouches[0].clientX - start.current;
          if (Math.abs(delta) > 55) advance(delta < 0 ? 1 : -1);
        }
        start.current = null;
      }}>
      <GalleryImage key={current.name} photo={current} />
      <span>{expanded ? "Reducir" : "Ampliar"} <span aria-hidden="true">{expanded ? "−" : "+"}</span></span>
    </button>
    <div className={styles.galleryControls}>
      {multiple && <button type="button" aria-label="Foto anterior" onClick={() => advance(-1)}>←</button>}
      <span aria-live="polite">{index + 1} / {pictures.length}</span>
      {multiple && <button type="button" aria-label="Foto siguiente" onClick={() => advance(1)}>→</button>}
    </div>
    <p className={styles.caption}>{current.alt}</p>
  </div>;
}

function GalleryImage({ photo }: { photo: Photo }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  return <>
    {status !== "ready" && <span className={styles.loading} role="status">
      {status === "loading" ? "Cargando foto…" : "No se pudo cargar la foto."}
    </span>}
    <img src={imageUrl(photo)} width={photo.width} height={photo.height} alt={photo.alt}
      style={{ visibility: status === "ready" ? "visible" : "hidden" }}
      onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
  </>;
}

function EquipmentSheet({ item, close }: { item: Equipment; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pictures = photos[item.id];
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} aria-labelledby="equipment-model" className={styles.sheet}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className={styles.sheetFrame}>
      <div className={styles.sheetBar}>
        <span>Ficha técnica <span aria-hidden="true">/</span> N.º {number(item.id)}</span>
        <button onClick={close} type="button" aria-label="Cerrar ficha">Cerrar <span aria-hidden="true">×</span></button>
      </div>
      <div className={styles.sheetBody} data-illustrated={!!pictures}>
        <div className={styles.sheetHeading}>
          <h2 id="equipment-model">{item.model}</h2>
          {item.kind && <p>{item.kind}</p>}
        </div>
        {pictures && <Gallery pictures={pictures} />}
        <div className={styles.info}>
          <p>{item.description}</p>
          <h3>Características principales</h3>
          {item.specs.map(group => <div key={group.title} className={styles.specs}>
            <h4>{group.title}</h4>
            <ul>{group.values.map(line => <li key={line}>{line}</li>)}</ul>
          </div>)}
          <a className="d-link" href={"mailto:" + company.email + "?subject=" + encodeURIComponent("Consulta sobre " + item.model)}>Consultar por este equipo <Arrow /></a>
        </div>
      </div>
    </div>
  </dialog>;
}

export function EquipmentCatalog() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [active, setActive] = useState<Equipment>();
  const opener = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const filtered = !!(query.trim() || category);
  const visible = equipment.filter(item => (!category || item.category === category) && matches(item, query.trim()));
  const illustrated = visible.filter(item => photos[item.id]);
  const others = visible.filter(item => !photos[item.id]);

  useEffect(() => {
    function syncHash() {
      const id = Number(location.hash.match(/^#equipo-(\d+)$/)?.[1]);
      const selection = equipment.find(item => item.id === id);
      setActive(selection);
      if (!selection && opener.current) {
        const trigger = opener.current;
        requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
      }
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  function open(item: Equipment, trigger: HTMLButtonElement) {
    opener.current = trigger;
    window.history.pushState(null, "", "#equipo-" + item.id);
    setActive(item);
  }

  function close() {
    if (opener.current) window.history.back();
    else {
      window.history.replaceState(null, "", location.pathname + location.search);
      setActive(undefined);
    }
  }

  function reset() {
    setCategory("");
    setQuery("");
    search.current?.focus();
  }

  return <>
    <section className={styles.hero} aria-labelledby="service-title">
      <div><h1 id="service-title">Nuestro equipamiento</h1>
        <p>Instrumentos y sistemas de medición para ensayos eléctricos y diagnóstico en campo.</p>
      </div>
      <img src="/images/equipos/1-2-05.webp" width="800" height="600" alt="Ensayo en campo con el sistema OMICRON" fetchPriority="high" />
    </section>
    <section className={styles.catalog} aria-label="Catálogo de equipamiento" id="catalogo">
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input ref={search} type="search" aria-label="Buscar por equipo, modelo o número" placeholder="Equipo, modelo o número" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <div className={styles.category}>
          <span aria-hidden="true">{category || "Todas las categorías"}</span>
          <select aria-label="Filtrar por categoría" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Todas las categorías</option>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className={styles.results}>
          <span role="status">{filtered ? visible.length + " de " : ""}{equipment.length} equipos</span>
          {filtered ? <button type="button" onClick={reset}>Limpiar filtros</button> :
            <a href="#listado">Ver listado completo ↓</a>}
        </div>
      </div>
      {illustrated.length > 0 && <>
        <h2 className="sr-only">Equipos con fotografías</h2>
        <div className={styles.grid}>
          {illustrated.map(item => {
            const pictures = photos[item.id];
            const cover = pictures[0];
            return <article key={item.id} className={styles.product}>
              <button type="button" aria-haspopup="dialog" onClick={event => open(item, event.currentTarget)} aria-label={"Ver ficha de " + item.model + ", equipo " + item.id}>
                <span className={styles.cover}>
                  <img src={imageUrl(cover, true)} width={cover.width} height={cover.height} alt={cover.alt} loading="lazy" />
                  <span className={styles.photoCount}>{pictures.length} {pictures.length === 1 ? "foto" : "fotos"}</span>
                </span>
                <span className={styles.cardText}>
                  <span className={styles.model}>{item.model}</span>
                  <span className={styles.kind}>{item.kind}</span>
                  <span className={styles.action}><span>N.º {number(item.id)}</span><span>Ver ficha <Arrow /></span></span>
                </span>
              </button>
            </article>;
          })}
        </div>
      </>}
      {!visible.length ? <div className={styles.empty}>
        <h2>No encontramos equipos</h2>
        <p>Probá con otra marca, modelo o categoría.</p>
        <button type="button" onClick={reset}>Ver todos los equipos</button>
      </div> : (!filtered || others.length > 0) && <section id="listado" className={styles.directory} aria-labelledby="list-title">
        <div className={styles.directoryTitle}>
          <h2 id="list-title">{filtered ? (illustrated.length ? "Otros resultados" : "Resultados") : "Listado completo"}</h2>
          <a href="#catalogo">Volver al buscador ↑</a>
        </div>
        {categories.map(group => {
          const entries = (filtered ? others : equipment).filter(item => item.category === group);
          if (!entries.length) return null;
          return <details key={group + filtered} open={filtered}>
            <summary><span>{group}</span><span>{entries.length}</span><span aria-hidden="true" /></summary>
            {entries.map(item => <button type="button" key={item.id} className={styles.row} aria-haspopup="dialog" onClick={event => open(item, event.currentTarget)}>
              <span>{number(item.id)}</span><strong>{item.model}</strong><span>{item.kind}</span><Arrow />
            </button>)}
          </details>;
        })}
      </section>}
      {active && <EquipmentSheet key={active.id} item={active} close={close} />}
    </section>
  </>;
}
