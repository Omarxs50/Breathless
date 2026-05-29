// ── Usar ruta relativa, no localhost hardcodeado ──────────────────────
const RESIDUOS_API = '';

document.addEventListener('DOMContentLoaded', () => {
  cargarResiduos();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModalResiduo();
  });

  document.getElementById('modal-editar-residuo')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-editar-residuo') cerrarModalResiduo();
  });

  document.getElementById('btn-cerrar-modal-residuo')?.addEventListener('click', cerrarModalResiduo);
  document.getElementById('btn-cancelar-residuo')?.addEventListener('click', cerrarModalResiduo);
  document.getElementById('form-editar-residuo')?.addEventListener('submit', guardarEdicionResiduo);
  document.getElementById('btn-download-csv-residuos')?.addEventListener('click', descargarCSVResiduos);

  document.getElementById('search-residuos')?.addEventListener('input', (e) => {
    filtrarResiduos(e.target.value.trim().toLowerCase());
  });
});

// ── Cargar residuos ───────────────────────────────────────────────────
async function cargarResiduos() {
  try {
    const res = await fetch(`${RESIDUOS_API}/api/residuos`, {
      credentials: 'include',                          // ← necesario para sesión
    });

    if (res.status === 401) {
      window.location.href = '/login.html';
      return;
    }

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    mostrarResiduosEnTabla(data);
  } catch (err) {
    console.error('❌ Error al cargar residuos:', err);
  }
}

// ── Mostrar en tabla ──────────────────────────────────────────────────
function mostrarResiduosEnTabla(residuos) {
  const tbody = document.getElementById('tabla-residuos');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (residuos.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:32px; color:#718096; font-weight:700;">
          Sin registros aún
        </td>
      </tr>`;
    return;
  }

  residuos.forEach(r => {
    const nombre       = r.nombre       || '—';
    const departamento = r.departamento || '—';
    const area         = r.area         || '—';
    const tipo         = r.tipo_residuo || r.tipo || '—';
    const peso         = r.peso_kg != null ? r.peso_kg : (r.peso != null ? r.peso : null);
    const fecha        = r.fecha_registro || r.fecha || null;

    const row = document.createElement('tr');
    row.id = `residuo-${r.id_residuo}`;
    row.innerHTML = `
      <td>${r.id_residuo}</td>
      <td>${nombre}</td>
      <td>${departamento}</td>
      <td>${area}</td>
      <td>${capitalize(tipo)}</td>
      <td>${peso != null ? Number(peso).toFixed(2) + ' kg' : '—'}</td>
      <td>${fecha ? new Date(fecha).toLocaleString() : 'N/A'}</td>
      <td>
        <button onclick="editarResiduo(${r.id_residuo})"
          style="background:#e0f2fe;color:#0369a1;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;margin-right:4px;">
          ✏️ Editar
        </button>
        <button onclick="eliminarResiduo(${r.id_residuo})"
          style="background:#fee2e2;color:#dc2626;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function capitalize(str) {
  if (!str || str === '—') return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ── Filtrar ───────────────────────────────────────────────────────────
function filtrarResiduos(query) {
  const filas = document.querySelectorAll('#tabla-residuos tr[id^="residuo-"]');
  filas.forEach(fila => {
    fila.style.display = fila.textContent.toLowerCase().includes(query) ? '' : 'none';
  });
}

// ── Editar ────────────────────────────────────────────────────────────
function editarResiduo(id) {
  const fila = document.getElementById(`residuo-${id}`);
  if (!fila) return alert('Residuo no encontrado');

  document.getElementById('editar-residuo-id').value           = id;
  document.getElementById('editar-residuo-nombre').value       = fila.children[1].textContent === '—' ? '' : fila.children[1].textContent;
  document.getElementById('editar-residuo-departamento').value = fila.children[2].textContent;
  document.getElementById('editar-residuo-area').value         = fila.children[3].textContent;
  document.getElementById('editar-residuo-tipo').value         = fila.children[4].textContent.toLowerCase();
  document.getElementById('editar-residuo-peso').value         = parseFloat(fila.children[5].textContent) || '';

  document.getElementById('modal-editar-residuo').style.display = 'block';
}

function cerrarModalResiduo() {
  document.getElementById('modal-editar-residuo').style.display = 'none';
  document.getElementById('form-editar-residuo').reset();
}

// ── Guardar edición ───────────────────────────────────────────────────
async function guardarEdicionResiduo(e) {
  e.preventDefault();

  const id = document.getElementById('editar-residuo-id').value;
  const payload = {
    nombre:       document.getElementById('editar-residuo-nombre').value,
    departamento: document.getElementById('editar-residuo-departamento').value,
    area:         document.getElementById('editar-residuo-area').value,
    tipo_residuo: document.getElementById('editar-residuo-tipo').value,
    peso_kg:      parseFloat(document.getElementById('editar-residuo-peso').value),
  };

  try {
    const res = await fetch(`${RESIDUOS_API}/api/residuos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (res.status === 401) { window.location.href = '/login.html'; return; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const updated = await res.json();

    const fila = document.getElementById(`residuo-${id}`);
    if (fila) {
      fila.children[1].textContent = updated.nombre       || '—';
      fila.children[2].textContent = updated.departamento || '—';
      fila.children[3].textContent = updated.area         || '—';
      fila.children[4].textContent = capitalize(updated.tipo_residuo || updated.tipo || '—');
      const p = updated.peso_kg != null ? updated.peso_kg : updated.peso;
      fila.children[5].textContent = p != null ? Number(p).toFixed(2) + ' kg' : '—';
      fila.children[6].textContent = updated.fecha_registro
        ? new Date(updated.fecha_registro).toLocaleString() : 'N/A';
    }

    alert('Residuo actualizado correctamente.');
    cerrarModalResiduo();
  } catch (err) {
    console.error('Error al actualizar residuo:', err);
    alert('No se pudo actualizar el residuo.');
  }
}

// ── Eliminar ──────────────────────────────────────────────────────────
async function eliminarResiduo(id) {
  if (!confirm('¿Seguro que quieres eliminar este residuo?')) return;

  try {
    const res = await fetch(`${RESIDUOS_API}/api/residuos/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });

    if (res.status === 401) { window.location.href = '/login.html'; return; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    document.getElementById(`residuo-${id}`)?.remove();
    alert('Residuo eliminado.');
  } catch (err) {
    console.error('Error al eliminar residuo:', err);
    alert('No se pudo eliminar el residuo.');
  }
}

// ── Exportar CSV ──────────────────────────────────────────────────────
function descargarCSVResiduos() {
  const filas = document.querySelectorAll('#tabla-residuos tr[id^="residuo-"]');

  if (filas.length === 0) {
    alert('No hay registros para exportar.');
    return;
  }

  let csv = 'id_residuo,nombre,departamento,area,tipo_residuo,peso_kg,fecha_registro\n';

  filas.forEach(fila => {
    const c = fila.children;
    const valores = [
      c[0].textContent, c[1].textContent, c[2].textContent,
      c[3].textContent, c[4].textContent, c[5].textContent,
      c[6].textContent,
    ].map(v => `"${v.replace(/"/g, '""')}"`).join(',');
    csv += valores + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `residuos_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}